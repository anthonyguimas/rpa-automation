import { createHash } from 'node:crypto'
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

export interface TelegramConfig {
  token: string
  allowedChatIds: number[]
  webhook?: { url: string; secret: string }
  port: number
}

export function loadDatabaseUrl(env: NodeJS.ProcessEnv = loadEnv()): string | undefined {
  return env.DATABASE_URL?.trim() || undefined
}

export function loadTelegramConfig(env: NodeJS.ProcessEnv = loadEnv()): TelegramConfig {
  const allowedChatIds = readList(env, 'TELEGRAM_ALLOWED_CHAT_IDS').map(Number)

  if (allowedChatIds.some((id) => !Number.isInteger(id))) {
    throw new AppError(
      'TELEGRAM_ALLOWED_CHAT_IDS deve ser uma lista de números separados por vírgula',
    )
  }

  const webhookUrl = (env.TELEGRAM_WEBHOOK_URL?.trim() || env.RENDER_EXTERNAL_URL?.trim())?.replace(
    /\/$/,
    '',
  )

  return {
    token: readRequired(env, 'TELEGRAM_BOT_TOKEN'),
    allowedChatIds,
    webhook: webhookUrl
      ? {
          url: webhookUrl,
          secret: createHash('sha256')
            .update(readRequired(env, 'TELEGRAM_WEBHOOK_SECRET'))
            .digest('hex'),
        }
      : undefined,
    port: Number(env.PORT) || 3000,
  }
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
