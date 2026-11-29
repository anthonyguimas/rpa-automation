import { readFile } from 'node:fs/promises'
import { AppError } from '../../common/errors'
import type { Product } from './catalog.types'

export class CatalogRepository {
  constructor(private readonly file: string) {}

  async findAll(): Promise<Product[]> {
    const content = await readFile(this.file, 'utf-8').catch(() => {
      throw new AppError(
        `Catálogo não encontrado em ${this.file} (use data/catalog.example.json como modelo)`,
      )
    })
    const products = JSON.parse(content) as Product[]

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
