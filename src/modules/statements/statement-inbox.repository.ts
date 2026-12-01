import { DOCUMENT_KEYS } from '../../consts'
import type { DocumentStore } from '../storage/document-store'
import type { StatementReading } from './statements.types'

export class StatementInboxRepository {
  constructor(private readonly store: DocumentStore) {}

  async list(): Promise<StatementReading[]> {
    return Object.values(await this.load())
  }

  async add(fileId: string, reading: StatementReading): Promise<StatementReading[]> {
    const inbox = { ...(await this.load()), [fileId]: reading }

    await this.store.write(DOCUMENT_KEYS.statementInbox, inbox)

    return Object.values(inbox)
  }

  async clear(): Promise<void> {
    await this.store.remove(DOCUMENT_KEYS.statementInbox)
  }

  private async load(): Promise<Record<string, StatementReading>> {
    return (
      (await this.store.read<Record<string, StatementReading>>(DOCUMENT_KEYS.statementInbox)) ?? {}
    )
  }
}
