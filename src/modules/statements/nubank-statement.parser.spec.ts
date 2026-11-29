import { parseNubankStatement } from './nubank-statement.parser'
import { line } from './statement-lines.fixture'

describe('parseNubankStatement', () => {
  const lines = [
    line(1, 539, [
      [58, '04 NOV 2026'],
      [120, 'Total de entradas'],
      [494, '+ 1.111,11'],
    ]),
    line(1, 518, [
      [120, 'Crédito em conta'],
      [509, '111,11'],
    ]),
    line(1, 497, [
      [120, 'Transferência recebida pelo Pix'],
      [262, 'DELIVERY APP SA -'],
      [510, '1.000,00'],
    ]),
    line(1, 477, [[262, '00.000.000/0001-00']]),
    line(1, 423, [
      [120, 'Total de saídas'],
      [494, '- 1.111,00'],
    ]),
    line(1, 402, [
      [120, 'Transferência enviada pelo Pix'],
      [262, 'Someone'],
      [500, '1.111,00'],
    ]),
    line(1, 328, [
      [120, 'Saldo do dia'],
      [515, '0,11'],
    ]),
  ]

  it('reads the inflows of each day and joins wrapped counterparty lines', () => {
    expect(parseNubankStatement(lines)).toEqual([
      {
        bank: 'nubank',
        date: '04/11/2026',
        amount: 111.11,
        description: 'Crédito em conta',
        payer: '',
      },
      {
        bank: 'nubank',
        date: '04/11/2026',
        amount: 1000,
        description: 'Transferência recebida pelo Pix',
        payer: 'DELIVERY APP SA - 00.000.000/0001-00',
      },
    ])
  })
})
