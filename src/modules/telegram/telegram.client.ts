import { setTimeout as sleep } from 'node:timers/promises'
import { AppError } from '../../common/errors'
import type { ApiResponse, Keyboard, TelegramMessage, TelegramUpdate } from './telegram.types'

export class TelegramClient {
  constructor(private readonly token: string) {}

  sendMessage(chatId: number, text: string, keyboard?: Keyboard): Promise<TelegramMessage> {
    return this.call('sendMessage', {
      chat_id: chatId,
      text,
      link_preview_options: { is_disabled: true },
      reply_markup: keyboard ? { inline_keyboard: keyboard } : undefined,
    })
  }

  async editMessage(chatId: number, messageId: number, text: string): Promise<void> {
    await this.call('editMessageText', { chat_id: chatId, message_id: messageId, text })
  }

  async answerCallback(callbackId: string, text?: string): Promise<void> {
    await this.call('answerCallbackQuery', { callback_query_id: callbackId, text })
  }

  async sendDocument(
    chatId: number,
    fileName: string,
    content: string,
    caption?: string,
  ): Promise<void> {
    const form = new FormData()

    form.append('chat_id', String(chatId))
    form.append('document', new Blob([content]), fileName)

    if (caption) form.append('caption', caption)

    await this.request('sendDocument', () => ({ method: 'POST', body: form }))
  }

  async downloadFile(fileId: string): Promise<Uint8Array> {
    const file = await this.call<{ file_path?: string }>('getFile', { file_id: fileId })

    if (!file.file_path) throw new AppError('O Telegram não liberou o arquivo para download')

    const response = await fetch(`https://api.telegram.org/file/bot${this.token}/${file.file_path}`)

    if (!response.ok)
      throw new AppError(`Falha ao baixar o arquivo do Telegram (${response.status})`)

    return new Uint8Array(await response.arrayBuffer())
  }

  getUpdates(offset: number, timeoutSeconds: number): Promise<TelegramUpdate[]> {
    return this.call('getUpdates', {
      offset,
      timeout: timeoutSeconds,
      allowed_updates: ['message', 'callback_query'],
    })
  }

  async setWebhook(url: string, secret: string): Promise<void> {
    await this.call('setWebhook', {
      url,
      secret_token: secret,
      allowed_updates: ['message', 'callback_query'],
    })
  }

  async deleteWebhook(): Promise<void> {
    await this.call('deleteWebhook', {})
  }

  private call<T>(method: string, payload: object): Promise<T> {
    return this.request(method, () => ({
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    }))
  }

  private async request<T>(method: string, init: () => RequestInit): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      const response = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, init())
      const body = (await response.json()) as ApiResponse<T>

      if (body.ok) return body.result as T

      const retryAfter = body.parameters?.retry_after

      if (body.error_code === 429 && retryAfter && attempt < 5) {
        await sleep(retryAfter * 1000)
        continue
      }

      throw new AppError(`Telegram recusou ${method}: ${body.description ?? response.status}`)
    }
  }
}
