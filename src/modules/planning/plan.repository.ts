import { AppError } from '../../common/errors'
import { DOCUMENT_KEYS } from '../../consts'
import type { DocumentStore } from '../storage/document-store'
import type { PlannedSale } from './planning.types'

export class PlanRepository {
  constructor(private readonly store: DocumentStore) {}

  async find(): Promise<PlannedSale[] | undefined> {
    return this.store.read<PlannedSale[]>(DOCUMENT_KEYS.plan)
  }

  async load(): Promise<PlannedSale[]> {
    const plan = await this.find()

    if (!plan) throw new AppError('Nenhum plano encontrado: gere o plano a partir dos extratos')

    return plan
  }

  async save(sales: PlannedSale[]): Promise<void> {
    await this.store.write(DOCUMENT_KEYS.plan, sales)
  }
}
