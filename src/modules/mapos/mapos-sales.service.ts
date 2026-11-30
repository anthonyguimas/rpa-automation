import { AppError } from '../../common/errors'
import { brDateToNumber, isBrDate } from '../../utils/date.utils'
import { parseBrl } from '../../utils/money.utils'
import type {
  ExistingSale,
  MaposSession,
  RegisteredSale,
  SaleInput,
  SaleItemInput,
} from './mapos.types'
import {
  isSuccessResult,
  parseSalesListing,
  readInputValue,
  readSaleNumber,
  readSaleTotal,
} from './mapos-html.parser'
import type { MaposHttpClient } from './mapos-http.client'

interface ProductOption {
  id: string
  label: string
  estoque: string
}

interface SaleSummary {
  total: number
  saleNumber: string
  description: string
  customerName: string
  customerId: string
}

export class MaposSalesService {
  constructor(private readonly http: MaposHttpClient) {}

  async registerSale(session: MaposSession, sale: SaleInput): Promise<RegisteredSale> {
    const saleId = await this.createSale(session, sale.date)

    for (const item of sale.items) await this.addItem(saleId, item)

    const summary = await this.readSummary(saleId, session)

    if (Math.abs(summary.total - sale.amount) >= 0.01) {
      throw new AppError(
        `Venda ${saleId} (#${summary.saleNumber}) somou ${summary.total} no MapOS, esperado ${sale.amount}; ficou aberta, sem faturar`,
      )
    }

    await this.invoice(saleId, summary, sale)

    return { saleId, saleNumber: summary.saleNumber, total: summary.total }
  }

  async findSalesOn(dates: string[]): Promise<ExistingSale[]> {
    const wanted = new Set(dates)
    const oldestDate = Math.min(...dates.map(brDateToNumber))
    const sales: ExistingSale[] = []

    for (let offset = 0; offset < 2000; offset += 10) {
      const rows = parseSalesListing(
        await this.http.getText(`/index.php/vendas/gerenciar/${offset}`),
      )

      if (!rows.length) break

      for (const row of rows.filter((candidate) => wanted.has(candidate.date))) {
        const total = readSaleTotal(
          await this.http.getText(`/index.php/vendas/visualizar/${row.saleId}`),
        )

        if (total !== undefined) sales.push({ ...row, total })
      }

      const pageIsOlder = rows.every(
        (row) => !isBrDate(row.date) || brDateToNumber(row.date) < oldestDate,
      )

      if (pageIsOlder) break
    }

    return sales
  }

  private async createSale(session: MaposSession, date: string): Promise<string> {
    const response = await this.http.postForm('/index.php/vendas/adicionar', {
      tipoVenda: 'c',
      cliente: session.customer.name,
      clientes_id: session.customer.id,
      clientes: '',
      dataVenda: date,
      tecnico: session.seller.name,
      usuarios_id: session.seller.id,
      finalidade: '1',
      cfop: '',
      chavRefDevNFe: '',
      destacar_icms: 'n',
      obs: '',
    })
    const saleId = response.headers.get('location')?.match(/vendas\/editar\/(\d+)/)?.[1]

    if (!saleId) throw new AppError(`MapOS não criou a venda (http ${response.status})`)

    return saleId
  }

  private async addItem(saleId: string, item: SaleItemInput): Promise<void> {
    const product = await this.findProductOption(item)
    const unitPrice = toMaposDecimal(item.unitPrice)
    const response = await this.http.postForm('/index.php/vendas/adicionarProduto', {
      idProduto: product.id,
      idVendasProduto: saleId,
      codigobarra: '',
      estoque: product.estoque,
      preco: unitPrice,
      produto: product.label,
      tdesc: 'r',
      desc: '',
      quantidade: String(item.quantity),
      obs: '',
      valpreco: unitPrice,
    })

    if (!isSuccessResult(await response.text())) {
      throw new AppError(`MapOS recusou o produto ${item.product} na venda ${saleId}`)
    }
  }

  private async findProductOption(item: SaleItemInput): Promise<ProductOption> {
    const term = encodeURIComponent(item.product).replace(/%20/g, '+')
    const options = await this.http.getJson<ProductOption[]>(
      `/index.php/os/autoCompleteProduto?term=${term}`,
    )
    const product = options.find((option) => option.id === item.productId)

    if (!product) {
      throw new AppError(`Produto ${item.product} (id ${item.productId}) não existe no MapOS`)
    }

    return product
  }

  private async readSummary(saleId: string, session: MaposSession): Promise<SaleSummary> {
    const page = await this.http.getText(`/index.php/vendas/editar/${saleId}`)
    const description = readInputValue(page, 'descricao') ?? ''

    return {
      total: parseBrl(readInputValue(page, 'total-venda') ?? ''),
      saleNumber: readSaleNumber(description),
      description,
      customerName: readInputValue(page, 'cliente') ?? session.customer.name,
      customerId: readInputValue(page, 'clientes_id') ?? session.customer.id,
    }
  }

  private async invoice(saleId: string, summary: SaleSummary, sale: SaleInput): Promise<void> {
    const amount = toMaposDecimal(summary.total)
    const response = await this.http.postForm('/index.php/vendas/faturar', {
      descricao: summary.description,
      cliente: summary.customerName,
      clientes_id: summary.customerId,
      vendas_id: saleId,
      valAdiantamento: '0,00',
      adin_lancam_id: '',
      valPresente: '',
      subvalor: amount,
      tipo: 'receita',
      valor: amount,
      vencimento: sale.date,
      recebido: '1',
      recebimento: sale.date,
      formaPgto: sale.paymentMethod,
      ati: '',
      valorEntrada: '',
      prazos: '1',
      formaPgtoPrazo: 'Dinheiro',
      faturar: '',
    })

    if (!isSuccessResult(await response.text())) {
      throw new AppError(`MapOS recusou o faturamento da venda ${saleId} (http ${response.status})`)
    }
  }
}

function toMaposDecimal(value: number): string {
  return value.toFixed(2)
}
