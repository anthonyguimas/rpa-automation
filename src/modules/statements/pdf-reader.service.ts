import { readFile } from 'node:fs/promises'
import type { TextLine } from './statements.types'

interface PdfTextItem {
  str: string
  transform: number[]
}

export class PdfReaderService {
  async readLines(path: string): Promise<TextLine[]> {
    const pdfjs = await this.loadPdfjs()
    const data = new Uint8Array(await readFile(path))
    const document = await pdfjs.getDocument({ data, useSystemFonts: true }).promise

    const lines: TextLine[] = []

    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber++) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()

      lines.push(...this.groupIntoLines(pageNumber, content.items as PdfTextItem[]))
    }

    return lines
  }

  private loadPdfjs(): Promise<typeof import('pdfjs-dist/legacy/build/pdf.mjs')> {
    const importNativeEsm = new Function('specifier', 'return import(specifier)')

    return importNativeEsm('pdfjs-dist/legacy/build/pdf.mjs')
  }

  private groupIntoLines(page: number, items: PdfTextItem[]): TextLine[] {
    const cellsByY = new Map<number, TextLine['cells']>()

    for (const item of items) {
      const text = item.str.trim()

      if (!text) continue

      const y = Math.round(item.transform[5])
      const lineY = [...cellsByY.keys()].find((key) => Math.abs(key - y) <= 2) ?? y

      cellsByY.set(lineY, [...(cellsByY.get(lineY) ?? []), { x: item.transform[4], text }])
    }

    return [...cellsByY.entries()]
      .sort(([yA], [yB]) => yB - yA)
      .map(([y, cells]) => {
        const sorted = [...cells].sort((a, b) => a.x - b.x)

        return { page, y, cells: sorted, text: sorted.map((cell) => cell.text).join(' ') }
      })
  }
}
