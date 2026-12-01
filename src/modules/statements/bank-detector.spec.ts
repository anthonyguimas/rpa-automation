import { detectBank } from './bank-detector'
import { line } from './statement-lines.fixture'

describe('detectBank', () => {
  it('trusts the bank in the file name', () => {
    expect(detectBank('Stone-Novembro.pdf', [])).toBe('stone')
    expect(detectBank('extrato-nubank.pdf', [])).toBe('nubank')
  })

  it('falls back to the bank mentioned most in the content', () => {
    const stoneLines = [
      line(1, 800, [[40, 'Instituição Stone Instituição de Pagamento']]),
      line(1, 780, [[40, 'Pix recebido de Nu Pagamentos']]),
      line(1, 760, [[40, 'stone.com.br']]),
    ]
    const nubankLines = [line(1, 800, [[40, 'Nu Pagamentos S.A. nubank.com.br']])]

    expect(detectBank('extrato.pdf', stoneLines)).toBe('stone')
    expect(detectBank('extrato.pdf', nubankLines)).toBe('nubank')
  })

  it('gives up when nothing points to a bank', () => {
    expect(detectBank('extrato.pdf', [line(1, 800, [[40, 'Saldo do dia']])])).toBeUndefined()
  })
})
