export type ProductCategory = 'drink' | 'dish' | 'snack' | 'combo'

export interface Product {
  id: string
  name: string
  price: number
  category: ProductCategory
}
