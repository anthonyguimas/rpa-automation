export interface TelegramDocument {
  file_id: string
  file_unique_id: string
  file_name?: string
  mime_type?: string
}

export interface TelegramMessage {
  message_id: number
  chat: { id: number }
  text?: string
  document?: TelegramDocument
  reply_to_message?: TelegramMessage
}

export interface TelegramCallbackQuery {
  id: string
  data?: string
  message?: TelegramMessage
}

export interface TelegramUpdate {
  update_id: number
  message?: TelegramMessage
  callback_query?: TelegramCallbackQuery
}

export interface InlineButton {
  text: string
  callback_data: string
}

export type Keyboard = InlineButton[][]

export interface ApiResponse<T> {
  ok: boolean
  result?: T
  description?: string
  error_code?: number
  parameters?: { retry_after?: number }
}
