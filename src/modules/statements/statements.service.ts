import { basename } from 'node:path'
import { AppError } from '../../common/errors'
import type { EntryClassifierService } from './entry-classifier.service'
import { parseNubankStatement } from './nubank-statement.parser'
import type { PdfReaderService } from './pdf-reader.service'
import type { RawEntry, StatementEntry, TextLine } from './statements.types'
import { parseStoneStatement } from './stone-statement.parser'

export class StatementsService {
  constructor(
    private readonly pdfReader: PdfReaderService,
    private readonly classifier: EntryClassifierService,
  ) {}

  async readEntries(files: string[]): Promise<StatementEntry[]> {
    const entries: StatementEntry[] = []

    for (const file of files) {
      const rawEntries = this.parse(file, await this.pdfReader.readLines(file))

      entries.push(...rawEntries.map((entry) => this.classifier.classify(entry)))
    }

    return entries
  }

  private parse(file: string, lines: TextLine[]): RawEntry[] {
    const name = basename(file).toLowerCase()

    if (name.includes('stone')) return parseStoneStatement(lines)
    if (name.includes('nubank')) return parseNubankStatement(lines)
    throw new AppError(
      `Não sei de qual banco é ${file}: o nome do arquivo deve ter "stone" ou "nubank"`,
    )
  }
}
