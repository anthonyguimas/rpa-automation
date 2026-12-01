import type { Bank, TextLine } from './statements.types'

export function detectBank(fileName: string, lines: TextLine[]): Bank | undefined {
  const name = fileName.toLowerCase()

  if (name.includes('stone')) return 'stone'
  if (name.includes('nubank')) return 'nubank'

  const text = lines
    .map((line) => line.text)
    .join(' ')
    .toLowerCase()
  const stoneMentions = text.split('stone').length - 1
  const nubankMentions = text.split('nubank').length - 1

  if (stoneMentions > nubankMentions) return 'stone'
  if (nubankMentions > stoneMentions) return 'nubank'

  return undefined
}
