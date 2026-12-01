import { AppError } from '../common/errors'
import { loadMaposConfig, loadPlanningConfig, loadTelegramConfig } from './env.config'

describe('env config', () => {
  it('reads the owner names as a list', () => {
    expect(loadPlanningConfig({ OWN_PAYERS: 'Jane Owner, Jâne Owner ' }).ownPayers).toEqual([
      'Jane Owner',
      'Jâne Owner',
    ])
  })

  it('refuses to plan without owner names', () => {
    expect(() => loadPlanningConfig({})).toThrow(AppError)
  })

  it('requires the MapOS credentials and defaults the NFCe e-mail to the login', () => {
    const config = loadMaposConfig({
      BASE_URL: 'https://erp.example.com/',
      EMAIL: 'user@example.com',
      PASSWORD: 'secret',
    })

    expect(config.baseUrl).toBe('https://erp.example.com')
    expect(config.nfceEmail).toBe('user@example.com')
    expect(() => loadMaposConfig({ EMAIL: 'user@example.com' })).toThrow(AppError)
  })

  it('polls Telegram locally and uses the webhook on Render', () => {
    const local = loadTelegramConfig({
      TELEGRAM_BOT_TOKEN: 'token',
      TELEGRAM_ALLOWED_CHAT_IDS: '123, -456',
    })

    expect(local.allowedChatIds).toEqual([123, -456])
    expect(local.webhook).toBeUndefined()

    const render = loadTelegramConfig({
      TELEGRAM_BOT_TOKEN: 'token',
      RENDER_EXTERNAL_URL: 'https://bot.onrender.com/',
      TELEGRAM_WEBHOOK_SECRET: 'a+b/c=',
      PORT: '10000',
    })

    expect(render.webhook?.url).toBe('https://bot.onrender.com')
    expect(render.webhook?.secret).toMatch(/^[0-9a-f]{64}$/)
    expect(render.port).toBe(10000)
  })

  it('refuses a webhook without a secret and chat ids that are not numbers', () => {
    expect(() =>
      loadTelegramConfig({ TELEGRAM_BOT_TOKEN: 'token', RENDER_EXTERNAL_URL: 'https://x' }),
    ).toThrow(AppError)
    expect(() =>
      loadTelegramConfig({ TELEGRAM_BOT_TOKEN: 'token', TELEGRAM_ALLOWED_CHAT_IDS: 'me' }),
    ).toThrow(AppError)
  })
})
