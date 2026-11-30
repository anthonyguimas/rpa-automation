import { AppError } from '../../common/errors'
import type { SaleListingRow } from './mapos.types'
import { parseJsonObject, parseSalesListing } from './mapos-html.parser'
import type { MaposHttpClient } from './mapos-http.client'

interface NfceEmissionResponse {
  status?: string
  message?: string
  url_danfe?: string
}

export class MaposNfceService {
  constructor(private readonly http: MaposHttpClient) {}

  async emit(saleId: string): Promise<string> {
    const response = await this.http.postForm('/index.php/vendas/gerarNfs', { idNfs: saleId })
    const text = await response.text()
    let body: NfceEmissionResponse

    try {
      body = JSON.parse(text) as NfceEmissionResponse
    } catch {
      throw new AppError(
        `NFCe da venda ${saleId}: resposta inesperada do MapOS (http ${response.status})`,
      )
    }

    if (body.status !== 'autorizado') {
      throw new AppError(
        `NFCe da venda ${saleId} não autorizada: ${body.message ?? 'sem mensagem'}`,
      )
    }

    return body.url_danfe ?? ''
  }

  async sendByEmail(saleId: string, email: string): Promise<void> {
    const response = await this.http.postForm('/index.php/vendas/enviarNfCe', {
      idEmailNfs: saleId,
      email,
    })

    if (parseJsonObject(await response.text())?.status !== 'sucesso') {
      throw new AppError(`Falhou o envio por e-mail da NFCe da venda ${saleId}`)
    }
  }

  async listSalesSince(minSaleNumber: number): Promise<Map<string, SaleListingRow>> {
    const rowsById = new Map<string, SaleListingRow>()

    for (let offset = 0; ; offset += 10) {
      const rows = parseSalesListing(
        await this.http.getText(`/index.php/vendas/gerenciar/${offset}`),
      )

      for (const row of rows) rowsById.set(row.saleId, row)

      const reachedOlderSales = rows.some((row) => row.saleNumber < minSaleNumber)

      if (!rows.length || reachedOlderSales) return rowsById
    }
  }
}
