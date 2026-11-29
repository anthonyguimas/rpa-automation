import { config as loadDotenv } from 'dotenv'
import { AppError } from '../common/errors'

export interface PlanningConfig {
  ownPayers: string[]
}

export interface MaposConfig {
  baseUrl: string
  email: string
  password: string
  nfceEmail: string
}

export function loadPlanningConfig(env: NodeJS.ProcessEnv = loadEnv()): PlanningConfig {
  const ownPayers = readList(env, 'OWN_PAYERS')

  if (!ownPayers.length) {
    throw new AppError(
      'Variável OWN_PAYERS não definida no .env: sem ela as transferências da dona viram venda',
    )
  }

  return { ownPayers }
}

export function loadMaposConfig(env: NodeJS.ProcessEnv = loadEnv()): MaposConfig {
  const email = readRequired(env, 'EMAIL')

  return {
    baseUrl: readRequired(env, 'BASE_URL').replace(/\/$/, ''),
    email,
    password: readRequired(env, 'PASSWORD'),
    nfceEmail: env.NFCE_EMAIL?.trim() || email,
  }
}

function loadEnv(): NodeJS.ProcessEnv {
  loadDotenv({ quiet: true })

  return process.env
}

function readRequired(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key]?.trim()

  if (!value) throw new AppError(`Variável ${key} não definida no .env (veja o .env.example)`)

  return value
}

function readList(env: NodeJS.ProcessEnv, key: string): string[] {
  return (env[key] ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}
