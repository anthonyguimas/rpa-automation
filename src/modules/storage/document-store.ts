export interface DocumentStore {
  read<T>(key: string): Promise<T | undefined>
  write<T>(key: string, content: T): Promise<void>
  remove(key: string): Promise<void>
  close(): Promise<void>
}
