import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { FileDocumentStore } from './file-document.store'

describe('FileDocumentStore', () => {
  let dir: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'documents-'))
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('keeps each key in the same JSON file the CLI always used', async () => {
    const store = new FileDocumentStore(dir)

    await store.write('output/plan', [{ id: 'a' }])

    expect(JSON.parse(await readFile(join(dir, 'output', 'plan.json'), 'utf-8'))).toEqual([
      { id: 'a' },
    ])
    expect(await store.read('output/plan')).toEqual([{ id: 'a' }])
  })

  it('returns nothing for missing or removed documents', async () => {
    const store = new FileDocumentStore(dir)

    expect(await store.read('catalog')).toBeUndefined()

    await store.write('catalog', [])
    await store.remove('catalog')

    expect(await store.read('catalog')).toBeUndefined()
  })
})
