import { AppError } from '../../common/errors'
import { detectBank } from './bank-detector'
import type { EntryClassifierService } from './entry-classifier.service'
import { parseNubankStatement } from './nubank-statement.parser'
import type { PdfReaderService } from './pdf-reader.service'
import type { StatementEntry, StatementFile, StatementReading } from './statements.types'
import { parseStoneStatement } from './stone-statement.parser'

export class StatementsService {
  constructor(
    private readonly pdfReader: PdfReaderService,
    private readonly classifier: EntryClassifierService,
  ) {}

  async read(file: StatementFile): Promise<StatementReading> {
    const lines = await this.pdfReader.readLines(file.data)
    const bank = detectBank(file.name, lines)

    if (!bank) {
      throw new AppError(
        `Não sei de qual banco é ${file.name}: não parece um extrato da Stone nem do Nubank`,
      )
    }

    const rawEntries = bank === 'stone' ? parseStoneStatement(lines) : parseNubankStatement(lines)

    return {
      name: file.name,
      bank,
      entries: rawEntries.map((entry) => this.classifier.classify(entry)),
    }
  }

  async readEntries(files: StatementFile[]): Promise<StatementEntry[]> {
    const entries: StatementEntry[] = []

    for (const file of files) entries.push(...(await this.read(file)).entries)

    return entries
  }
}
