import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { DocumentStore } from './document-store'

export class FileDocumentStore implements DocumentStore {
  constructor(private readonly dir: string) {}

  async read<T>(key: string): Promise<T | undefined> {
    const content = await readFile(this.fileFor(key), 'utf-8').catch(() => undefined)

    return content === undefined ? undefined : (JSON.parse(content) as T)
  }

  async write<T>(key: string, content: T): Promise<void> {
    const file = this.fileFor(key)

    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, JSON.stringify(content, null, 2))
  }

  async remove(key: string): Promise<void> {
    await rm(this.fileFor(key), { force: true })
  }

  async close(): Promise<void> {}

  fileFor(key: string): string {
    return join(this.dir, `${key}.json`)
  }
}
