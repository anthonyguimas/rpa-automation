import { AppError } from '../../common/errors'
import { DOCUMENT_KEYS } from '../../consts'
import type { DocumentStore } from '../storage/document-store'
import type { Product } from './catalog.types'

export class CatalogRepository {
  constructor(private readonly store: DocumentStore) {}

  async findAll(): Promise<Product[]> {
    const products = await this.store.read<Product[]>(DOCUMENT_KEYS.catalog)

    if (!products) {
      throw new AppError(
        'Catálogo não encontrado (use data/catalog.example.json como modelo em data/catalog.json)',
      )
    }

    for (const [index, product] of products.entries()) this.assertValid(product, index)

    return products
  }

  private assertValid(product: Product, index: number): void {
    const isValid =
      typeof product.id === 'string' &&
      typeof product.name === 'string' &&
      product.price > 0 &&
      ['drink', 'dish', 'snack', 'combo'].includes(product.category)

    if (!isValid) {
      throw new AppError(
        `Produto inválido no catálogo (posição ${index}): ${JSON.stringify(product)}`,
      )
    }
  }
}
