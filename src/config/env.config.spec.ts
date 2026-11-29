import { AppError } from '../common/errors'
import { loadMaposConfig, loadPlanningConfig } from './env.config'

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
})
