export function isBrDate(date: string): boolean {
  return date.match(/^\d{2}\/\d{2}\/\d{4}$/) !== null
}

export function brDateToNumber(date: string): number {
  const match = date.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)

  if (!match) throw new Error(`Data inválida: ${date}`)

  return Number(`${match[3]}${match[2]}${match[1]}`)
}

export function expandShortYear(date: string): string {
  const [day, month, year] = date.split('/')

  return `${day}/${month}/20${year}`
}

export function todayBr(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')

  return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`
}
