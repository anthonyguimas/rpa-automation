import { DOCUMENT_KEYS } from '../../consts'
import type { DocumentStore } from '../storage/document-store'
import type { LaunchRegistry } from './launch.types'

export class LaunchRegistryRepository {
  constructor(private readonly store: DocumentStore) {}

  async load(): Promise<LaunchRegistry> {
    return (await this.store.read<LaunchRegistry>(DOCUMENT_KEYS.launchRegistry)) ?? {}
  }

  async save(registry: LaunchRegistry): Promise<void> {
    await this.store.write(DOCUMENT_KEYS.launchRegistry, registry)
  }
}
