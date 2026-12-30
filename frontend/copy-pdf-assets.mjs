import { cpSync, mkdirSync } from 'node:fs'

const destination = 'public/pdfjs'
mkdirSync(destination, { recursive: true })
for (const asset of [
  'legacy/build/pdf.worker.min.mjs',
  'standard_fonts',
  'wasm',
  'LICENSE',
]) {
  cpSync(`node_modules/pdfjs-dist/${asset}`, `${destination}/${asset}`, {
    recursive: true,
  })
}
