import { join } from 'node:path'
import type { CompositionRules } from './modules/planning/sale-composer'

export const DATA_DIR = 'data'
export const STATEMENTS_DIR = join('data', 'statements')
export const PLAN_CSV_FILE = join('data', 'output', 'plan.csv')

export const DOCUMENT_KEYS = {
  catalog: 'catalog',
  settings: 'settings',
  plan: 'output/plan',
  launchRegistry: 'output/launched',
  statementInbox: 'output/statement-inbox',
}

export const DEFAULT_COMPOSITION_RULES: CompositionRules = {
  maxPriceAdjustment: 1,
  maxQuantity: { drink: 6, dish: 6, snack: 6, combo: 1 },
  allowedPairs: [
    ['dish', 'drink'],
    ['combo', 'dish'],
    ['combo', 'snack'],
    ['combo', 'drink'],
    ['dish', 'snack'],
    ['snack', 'drink'],
  ],
  maxComboComplementQuantity: 3,
}
