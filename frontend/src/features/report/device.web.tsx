import { del, set } from 'idb-keyval'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useCallback, useState } from 'react'
import { Modal, View } from 'react-native'

import { Button, Copy, ui } from '@/shared/ui'

export async function readCopy(uri_fromCache_api: string) {
  try {
    return new Uint8Array(await (await fetch(uri_fromCache_api)).arrayBuffer())
  } finally {
    URL.revokeObjectURL(uri_fromCache_api)
  }
}
function pdfBlob(bytes_fromReport_api: Uint8Array) {
  return new Blob([new Uint8Array(bytes_fromReport_api)], { type: 'application/pdf' })
}
export function keepPdf(bytes_fromReport_api: Uint8Array, name_fromReport_api: string) {
  return set(name_fromReport_api, pdfBlob(bytes_fromReport_api))
}
export function removePendingPdf(name_fromJournal_api: string) {
  return del(name_fromJournal_api)
}
export function sharePdf(bytes_fromReport_api: Uint8Array, name_fromReport_api: string) {
  const url_fromPdf_api = URL.createObjectURL(pdfBlob(bytes_fromReport_api))
  const link_fromBrowser_api = document.createElement('a')
  link_fromBrowser_api.href = url_fromPdf_api
  link_fromBrowser_api.download = name_fromReport_api
  link_fromBrowser_api.click()
  setTimeout(() => {
    URL.revokeObjectURL(url_fromPdf_api)
  }, 60000)
  return Promise.resolve()
}

async function renderPage(
  pdf_fromFile_component: PDFDocumentProxy,
  number_fromView_component: number,
) {
  const page_fromFile_component = await pdf_fromFile_component.getPage(
    number_fromView_component,
  )
  const viewport_fromPage_component = page_fromFile_component.getViewport({ scale: 2 })
  const canvas_fromBrowser_component = document.createElement('canvas')
  canvas_fromBrowser_component.width = viewport_fromPage_component.width
  canvas_fromBrowser_component.height = viewport_fromPage_component.height
  canvas_fromBrowser_component.style.width = '100%'
  canvas_fromBrowser_component.setAttribute(
    'aria-label',
    `Inspection PDF page ${String(number_fromView_component)}`,
  )
  await page_fromFile_component.render({
    canvas: canvas_fromBrowser_component,
    viewport: viewport_fromPage_component,
  }).promise
  page_fromFile_component.cleanup()
  return {
    pdf: pdf_fromFile_component,
    number: number_fromView_component,
    canvas: canvas_fromBrowser_component,
  }
}

export function usePdfViewer() {
  const [page_fromState_component, setPage_fromState_component] =
    useState<Awaited<ReturnType<typeof renderPage>>>()
  const [busy_fromState_component, setBusy_fromState_component] = useState(false)
  const [error_fromState_component, setError_fromState_component] = useState('')
  const [zoomed_fromState_component, setZoomed_fromState_component] = useState(false)
  const pdf_fromPage_component = page_fromState_component?.pdf
  const release_fromView_component = useCallback(
    (view_fromBrowser_component: HTMLDivElement | null) => {
      if (!view_fromBrowser_component || !pdf_fromPage_component) return
      return () => {
        void pdf_fromPage_component.loadingTask.destroy()
      }
    },
    [pdf_fromPage_component],
  )

  function closePages() {
    setPage_fromState_component(undefined)
    setZoomed_fromState_component(false)
    setError_fromState_component('')
  }
  async function openPages(bytes_fromFile_component: Uint8Array) {
    const renderer_fromModule_component = await import('pdfjs-dist/legacy/build/pdf.mjs')
    renderer_fromModule_component.GlobalWorkerOptions.workerSrc =
      '/pdfjs/legacy/build/pdf.worker.min.mjs'
    const task_fromFile_component = renderer_fromModule_component.getDocument({
      data: bytes_fromFile_component.slice(),
      standardFontDataUrl: '/pdfjs/standard_fonts/',
      wasmUrl: '/pdfjs/wasm/',
    })
    try {
      setPage_fromState_component(
        await renderPage(await task_fromFile_component.promise, 1),
      )
    } catch (error_fromFile_component) {
      await task_fromFile_component.destroy()
      throw Error('Could not display the PDF. Please try again.', {
        cause: error_fromFile_component,
      })
    }
  }
  async function turnPage(number_fromView_component: number) {
    if (!pdf_fromPage_component || busy_fromState_component) return
    setBusy_fromState_component(true)
    setError_fromState_component('')
    try {
      const next_fromFile_component = await renderPage(
        pdf_fromPage_component,
        number_fromView_component,
      )
      setPage_fromState_component((current_fromState_component) =>
        current_fromState_component?.pdf === pdf_fromPage_component
          ? next_fromFile_component
          : current_fromState_component,
      )
    } catch {
      setError_fromState_component('Could not load this page. Try again.')
    } finally {
      setBusy_fromState_component(false)
    }
  }
  return {
    open: openPages,
    pages: page_fromState_component && (
      <Modal onRequestClose={closePages}>
        <View style={{ flex: 1, backgroundColor: 'white' }}>
          <View
            style={[ui.row, { justifyContent: 'space-between', paddingHorizontal: 12 }]}
          >
            <Button
              title={zoomed_fromState_component ? 'Fit page' : 'Zoom in'}
              link
              onPress={() => {
                setZoomed_fromState_component(!zoomed_fromState_component)
              }}
            />
            <Button title="Close PDF" link onPress={closePages} />
          </View>
          <div
            ref={release_fromView_component}
            style={{ flex: 1, overflow: 'auto', background: '#e8e8e6', padding: 10 }}
          >
            <div
              key={page_fromState_component.number}
              style={{
                width: zoomed_fromState_component ? '175%' : '100%',
                maxWidth: zoomed_fromState_component ? 1224 : 900,
                margin: 'auto',
              }}
              ref={(element_fromBrowser_component) => {
                element_fromBrowser_component?.replaceChildren(
                  page_fromState_component.canvas,
                )
              }}
            />
          </div>
          {!!error_fromState_component && <Copy>{error_fromState_component}</Copy>}
          <View style={[ui.row, { justifyContent: 'space-between', padding: 12 }]}>
            <Button
              title="Previous"
              disabled={busy_fromState_component || page_fromState_component.number === 1}
              onPress={() => void turnPage(page_fromState_component.number - 1)}
            />
            <Copy>
              Page {page_fromState_component.number} of{' '}
              {page_fromState_component.pdf.numPages}
            </Copy>
            <Button
              title="Next"
              disabled={
                busy_fromState_component ||
                page_fromState_component.number === page_fromState_component.pdf.numPages
              }
              onPress={() => void turnPage(page_fromState_component.number + 1)}
            />
          </View>
        </View>
      </Modal>
    ),
  }
}
