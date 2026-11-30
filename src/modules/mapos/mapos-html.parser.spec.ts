import {
  isSuccessResult,
  parseSalesListing,
  readInputValue,
  readSaleNumber,
  readSaleTotal,
} from './mapos-html.parser'

describe('mapos html parser', () => {
  it('reads an input value by id', () => {
    const html = '<input type="hidden" id="total-venda" value=" 123,45 ">'

    expect(readInputValue(html, 'total-venda')).toBe('123,45')
    expect(readInputValue(html, 'missing')).toBeUndefined()
  })

  it('reads the sale number from the invoice description', () => {
    expect(readSaleNumber('Fatura de Venda - 42 ')).toBe('42')
  })

  it('tells sales with and without NFCe apart in the listing', () => {
    const html = [
      '<table><tr><th>#</th></tr>',
      '<tr><td>11</td><td>12/11/2026</td><td><a href="/vendas/visualizar/1002">ver</a>',
      '<a title="Gerar Nota Consumidor">Gerar NFCe</a></td></tr>',
      '<tr><td>10</td><td>11/11/2026</td><td><a href="/vendas/visualizar/1001">ver</a>Cancelar NFCe</td></tr>',
    ].join('')

    expect(parseSalesListing(html)).toEqual([
      { saleId: '1002', saleNumber: 11, date: '12/11/2026', hasNfce: false },
      { saleId: '1001', saleNumber: 10, date: '11/11/2026', hasNfce: true },
    ])
  })

  it('reads the sale total from the sale page', () => {
    expect(readSaleTotal('<p>Valor Total: R$ 1.234,50</p>')).toBe(1234.5)
    expect(readSaleTotal('<p>sem total</p>')).toBeUndefined()
  })

  it('recognizes a successful ajax result', () => {
    expect(isSuccessResult('{"result":true}')).toBe(true)
    expect(isSuccessResult('{"result":false}')).toBe(false)
  })
})
