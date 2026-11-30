import { AppError } from '../../common/errors'

export type FormData = Record<string, string>

export class MaposHttpClient {
  private readonly cookies = new Map<string, string>()

  constructor(private readonly baseUrl: string) {}

  get(path: string, headers: Record<string, string> = {}): Promise<Response> {
    return this.send('GET', path, undefined, headers)
  }

  postForm(path: string, form: FormData, headers: Record<string, string> = {}): Promise<Response> {
    return this.send('POST', path, form, headers)
  }

  async getText(path: string): Promise<string> {
    return (await this.get(path)).text()
  }

  async getJson<T>(path: string): Promise<T> {
    return JSON.parse(await this.getText(path)) as T
  }

  url(path: string): string {
    return `${this.baseUrl}${path}`
  }

  private async send(
    method: 'GET' | 'POST',
    path: string,
    form: FormData | undefined,
    extraHeaders: Record<string, string>,
  ): Promise<Response> {
    const response = await fetch(this.url(path), {
      method,
      headers: this.headersFor(form, extraHeaders),
      body: form ? new URLSearchParams(form).toString() : undefined,
      redirect: 'manual',
    })

    this.storeCookies(response)

    const redirectsToLogin = (response.headers.get('location') ?? '').includes('mapos/login')

    if (redirectsToLogin && !path.includes('/mapos/')) {
      throw new AppError(`Sessão do MapOS expirou em ${path}`)
    }

    return response
  }

  private headersFor(form: FormData | undefined, extraHeaders: Record<string, string>) {
    const headers: Record<string, string> = {
      'user-agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36',
      'accept-language': 'pt-br',
      ...extraHeaders,
    }

    if (this.cookies.size) {
      headers.cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ')
    }

    if (form) {
      headers['content-type'] = 'application/x-www-form-urlencoded; charset=UTF-8'
      headers['x-requested-with'] = 'XMLHttpRequest'
      headers.origin = this.baseUrl
    }

    return headers
  }

  private storeCookies(response: Response): void {
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';')
      const separator = pair.indexOf('=')

      this.cookies.set(pair.slice(0, separator).trim(), pair.slice(separator + 1).trim())
    }
  }
}
