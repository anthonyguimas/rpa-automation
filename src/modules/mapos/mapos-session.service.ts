import { AppError } from '../../common/errors'
import { logger } from '../../common/logger'
import type { MaposCredentials, MaposSession } from './mapos.types'
import { isSuccessResult } from './mapos-html.parser'
import type { MaposHttpClient } from './mapos-http.client'

export class MaposSessionService {
  constructor(
    private readonly http: MaposHttpClient,
    private readonly credentials: MaposCredentials,
  ) {}

  async login(): Promise<MaposSession> {
    await this.http.get('/index.php/mapos/login')

    const response = await this.http.postForm(
      '/index.php/mapos/verificarLogin?ajax=true',
      { email: this.credentials.email, senha: this.credentials.password },
      { referer: this.http.url('/index.php/mapos/login') },
    )

    if (!isSuccessResult(await response.text())) throw new AppError('Login no MapOS recusado')

    const session = {
      seller: await this.loggedSeller(),
      customer: await this.defaultCustomer(),
    }

    logger.info({ vendedor: session.seller.name }, 'Login no MapOS ok')

    return session
  }

  private async loggedSeller() {
    const newSalePage = await this.http.getText('/index.php/vendas/adicionar')
    const sellerId = newSalePage.match(/usuarioConAut\?term=(\d+)/)?.[1]

    if (!sellerId) throw new AppError('Login sem sessão: vendedor não encontrado na tela de venda')

    const seller = await this.http.getJson<{ id: string; tecnico: string }>(
      `/vendas/usuarioConAut?term=${sellerId}`,
    )

    return { id: seller.id, name: seller.tecnico }
  }

  private async defaultCustomer() {
    const customer = await this.http.getJson<{ id: string; nome: string }>(
      '/vendas/clienteConAut?term=Consumidor',
    )

    return { id: customer.id, name: customer.nome }
  }
}
