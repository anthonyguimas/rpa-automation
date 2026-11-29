import { join } from 'node:path'
import type { CompositionRules } from './modules/planning/sale-composer'

export const STATEMENTS_DIR = join('data', 'statements')
export const CATALOG_FILE = join('data', 'catalog.json')
export const SETTINGS_FILE = join('data', 'settings.json')
export const PLAN_JSON_FILE = join('data', 'output', 'plan.json')
export const PLAN_CSV_FILE = join('data', 'output', 'plan.csv')
export const LAUNCH_REGISTRY_FILE = join('data', 'output', 'launched.json')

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
