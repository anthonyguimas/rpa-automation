import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { LaunchRegistry } from './launch.types'

export class LaunchRegistryRepository {
  constructor(private readonly file: string) {}

  async load(): Promise<LaunchRegistry> {
    if (!existsSync(this.file)) return {}

    return JSON.parse(await readFile(this.file, 'utf-8')) as LaunchRegistry
  }

  async save(registry: LaunchRegistry): Promise<void> {
    await mkdir(dirname(this.file), { recursive: true })
    await writeFile(this.file, JSON.stringify(registry, null, 2))
  }
}
