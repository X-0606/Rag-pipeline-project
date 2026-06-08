import { createRequire } from 'module'
const require = createRequire(import.meta.url)
const pdfParse = require('pdf-parse')

export async function extractTextFromBuffer(buffer) {
  const { text} = await pdfParse(buffer)
  return text
}