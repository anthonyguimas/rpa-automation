import { Pool } from 'pg'
import { logger } from '../../common/logger'
import type { DocumentStore } from './document-store'

export class PostgresDocumentStore implements DocumentStore {
  private readonly pool: Pool
  private ready?: Promise<void>

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString, max: 2, idleTimeoutMillis: 10_000 })
    this.pool.on('error', (error) => logger.warn({ error }, 'Conexão ociosa com o banco caiu'))
  }

  async read<T>(key: string): Promise<T | undefined> {
    await this.ensureTable()

    const result = await this.pool.query<{ content: T }>(
      'select content from documents where key = $1',
      [key],
    )

    return result.rows[0]?.content
  }

  async write<T>(key: string, content: T): Promise<void> {
    await this.ensureTable()
    await this.pool.query(
      `insert into documents (key, content, updated_at) values ($1, $2::jsonb, now())
       on conflict (key) do update set content = excluded.content, updated_at = now()`,
      [key, JSON.stringify(content)],
    )
  }

  async remove(key: string): Promise<void> {
    await this.ensureTable()
    await this.pool.query('delete from documents where key = $1', [key])
  }

  async close(): Promise<void> {
    await this.pool.end()
  }

  private ensureTable(): Promise<void> {
    this.ready ??= this.pool
      .query(
        `create table if not exists documents (
           key text primary key,
           content jsonb not null,
           updated_at timestamptz not null default now()
         )`,
      )
      .then(() => undefined)
      .catch((error: unknown) => {
        this.ready = undefined
        throw error
      })

    return this.ready
  }
}
