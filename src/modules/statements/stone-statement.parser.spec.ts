import { line } from './statement-lines.fixture'
import { parseStoneStatement } from './stone-statement.parser'

describe('parseStoneStatement', () => {
  const lines = [
    line(1, 590, [
      [26, 'DATA'],
      [76, 'TIPO'],
      [121, 'DESCRIÇÃO'],
      [294, 'VALOR'],
    ]),
    line(1, 571, [
      [121, 'Jane Doe'],
      [428, 'BANK A'],
    ]),
    line(1, 565, [
      [26, '29/11/26'],
      [76, 'Saída'],
      [294, '- R$ 200,00'],
      [361, 'R$ 7,02'],
    ]),
    line(1, 559, [[121, 'Transferência | Pix']]),
    line(1, 529, [[121, 'Recebimento vendas']]),
    line(1, 523, [
      [26, '28/11/26'],
      [76, 'Entrada'],
      [294, 'R$ 12,34'],
      [361, 'R$ 100,00'],
    ]),
    line(1, 517, [[121, 'Antecipação']]),
    line(1, 400, [
      [121, 'JOHN SMITH'],
      [428, 'BANK B'],
    ]),
    line(1, 394, [
      [26, '28/11/26'],
      [76, 'Entrada'],
      [294, 'R$ 45,60'],
      [361, 'R$ 87,66'],
    ]),
    line(1, 388, [[121, 'Pix | Maquininha']]),
  ]

  it('reads only inflows, with payer and transaction type', () => {
    expect(parseStoneStatement(lines)).toEqual([
      {
        bank: 'stone',
        date: '28/11/2026',
        amount: 12.34,
        payer: 'Recebimento vendas',
        description: 'Antecipação',
      },
      {
        bank: 'stone',
        date: '28/11/2026',
        amount: 45.6,
        payer: 'JOHN SMITH',
        description: 'Pix | Maquininha',
      },
    ])
  })
})
