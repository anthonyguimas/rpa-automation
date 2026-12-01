import { splitMessage } from './bot-messages'
import type { TelegramClient } from './telegram.client'
import type { Keyboard } from './telegram.types'

export class TelegramChat {
  constructor(
    private readonly client: TelegramClient,
    readonly id: number,
  ) {}

  async say(text: string, keyboard?: Keyboard): Promise<void> {
    const chunks = splitMessage(text)

    for (const [index, chunk] of chunks.entries()) {
      await this.client.sendMessage(
        this.id,
        chunk,
        index === chunks.length - 1 ? keyboard : undefined,
      )
    }
  }

  async edit(messageId: number, text: string): Promise<void> {
    await this.client.editMessage(this.id, messageId, splitMessage(text)[0] ?? text)
  }

  async sendFile(fileName: string, content: string, caption?: string): Promise<void> {
    await this.client.sendDocument(this.id, fileName, content, caption)
  }

  downloadFile(fileId: string): Promise<Uint8Array> {
    return this.client.downloadFile(fileId)
  }
}
