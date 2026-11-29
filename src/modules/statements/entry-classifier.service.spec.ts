import { EntryClassifierService } from './entry-classifier.service'
import type { RawEntry } from './statements.types'

describe('EntryClassifierService', () => {
  const classifier = new EntryClassifierService(['Jane Owner'])
  const stone = (payer: string, description: string, amount = 10): RawEntry => ({
    bank: 'stone',
    date: '01/11/2026',
    amount,
    payer,
    description,
  })

  it.each([
    [stone('Recebimento vendas', 'Antecipação'), 'card', 'sale', 'Crédito'],
    [stone('Recebimento vendas', 'Maestro | Débito'), 'card', 'sale', 'Débito'],
    [stone('JOHN SMITH', 'Pix | Maquininha'), 'pix-terminal', 'sale', 'Pix'],
    [stone('JOHN SMITH', 'Transferência | Pix'), 'pix-transfer', 'sale', 'Pix'],
    [stone('Jane Owner', 'Transferência | Pix'), 'own-transfer', 'ignore', 'Pix'],
    [stone('Jâne  OWNER', 'Transferência | Pix'), 'own-transfer', 'ignore', 'Pix'],
    [stone('PLUXEE BENEFICIOS', 'Transferência | TED'), 'meal-voucher', 'sale', 'Crédito'],
    [
      stone('PLUXEE BENEFICIOS', 'Transferência | TED', 0.01),
      'validation-deposit',
      'ignore',
      'Crédito',
    ],
    [stone('SOMETHING', 'Boleto'), 'unknown', 'review', 'Pix'],
  ])('classifies stone entry %#', (entry, kind, decision, paymentMethod) => {
    expect(classifier.classify(entry)).toMatchObject({ kind, decision, paymentMethod })
  })

  it.each([
    ['IFOOD PAGO INSTITUICAO', 'Transferência recebida pelo Pix', 'ifood', 'sale'],
    ['', 'Crédito em conta', 'account-credit', 'sale'],
    ['Jane Owner - BANK', 'Transferência recebida pelo Pix', 'own-transfer', 'ignore'],
    ['', 'Resgate de empréstimo', 'not-a-sale', 'ignore'],
  ])('classifies nubank entry from %s', (payer, description, kind, decision) => {
    const entry: RawEntry = { bank: 'nubank', date: '01/11/2026', amount: 10, payer, description }

    expect(classifier.classify(entry)).toMatchObject({ kind, decision })
  })
})
