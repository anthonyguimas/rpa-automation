import { AppError } from '../common/errors'
import { logger } from '../common/logger'
import type { DocumentStore } from '../modules/storage/document-store'
import { FileDocumentStore } from '../modules/storage/file-document.store'
import type { Command } from './command'

export class PushDataCommand implements Command {
  constructor(
    private readonly source: FileDocumentStore,
    private readonly target: DocumentStore,
    private readonly keys: string[],
  ) {}

  async run(): Promise<void> {
    if (this.target instanceof FileDocumentStore) {
      throw new AppError('Defina DATABASE_URL no .env para enviar os dados ao banco')
    }

    for (const key of this.keys) {
      const content = await this.source.read(key)

      if (content === undefined) {
        logger.warn(`${this.source.fileFor(key)} não existe: pulando`)
        continue
      }

      await this.target.write(key, content)
      logger.info(`${this.source.fileFor(key)} enviado ao banco`)
    }
  }
}
