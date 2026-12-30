import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'

import { readCopy } from './device'
import type { ReportModel } from './model'
import { renderPdf } from './pdf'

async function photoCopy(url_fromItem_api: string, edge_fromSize_api: number) {
  const context_fromPhoto_api = ImageManipulator.manipulate(url_fromItem_api, {
    maxWidth: edge_fromSize_api,
    maxHeight: edge_fromSize_api,
  })
  try {
    const image_fromPhoto_api = await context_fromPhoto_api.renderAsync()
    try {
      const copy_fromPhoto_api = await image_fromPhoto_api.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.76,
      })
      return await readCopy(copy_fromPhoto_api.uri)
    } finally {
      image_fromPhoto_api.release()
    }
  } finally {
    context_fromPhoto_api.release()
  }
}

export async function generatePdf(report_fromView_api: ReportModel) {
  for (const edge_fromSize_api of [1200, 800, 480]) {
    const bytes_fromReport_api = await renderPdf(
      report_fromView_api,
      (url_fromItem_api) => photoCopy(url_fromItem_api, edge_fromSize_api),
    )
    if (bytes_fromReport_api.byteLength < 20 * 1024 * 1024 - 4096)
      return bytes_fromReport_api
  }
  throw Error(
    'The PDF is too large to save. Review the attached photos before confirming.',
  )
}
