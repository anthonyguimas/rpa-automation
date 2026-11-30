import type { SaleListingRow } from './mapos.types'

export function readInputValue(html: string, id: string): string | undefined {
  const tag = html.match(new RegExp(`<input[^>]*\\bid="${id}"[^>]*>`))?.[0]

  return tag?.match(/\bvalue="([^"]*)"/)?.[1]?.trim()
}

export function readSaleNumber(description: string): string {
  return description.match(/(\d+)\s*$/)?.[1] ?? ''
}

export function parseSalesListing(html: string): SaleListingRow[] {
  return html
    .split(/<tr/)
    .slice(1)
    .flatMap((row) => {
      const saleId = row.match(/vendas\/visualizar\/(\d+)/)?.[1]

      if (!saleId) return []

      return [
        {
          saleId,
          saleNumber: Number(row.match(/<td[^>]*>\s*(\d+)\s*<\/td>/)?.[1]),
          hasNfce: !row.includes('title="Gerar Nota Consumidor"'),
        },
      ]
    })
}

export function isSuccessResult(body: string): boolean {
  return parseJsonObject(body)?.result === true
}

export function parseJsonObject(body: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(body)

    return typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : undefined
  } catch {
    return undefined
  }
}
