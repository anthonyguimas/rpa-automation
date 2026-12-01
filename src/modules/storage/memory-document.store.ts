import type { DocumentStore } from './document-store'

export class MemoryDocumentStore implements DocumentStore {
  private readonly documents = new Map<string, string>()

  async read<T>(key: string): Promise<T | undefined> {
    const content = this.documents.get(key)

    return content === undefined ? undefined : (JSON.parse(content) as T)
  }

  async write<T>(key: string, content: T): Promise<void> {
    this.documents.set(key, JSON.stringify(content))
  }

  async remove(key: string): Promise<void> {
    this.documents.delete(key)
  }

  async close(): Promise<void> {}
}
