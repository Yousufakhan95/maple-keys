import { File, Paths } from 'expo-file-system'
import { printAsync } from 'expo-print'
import { shareAsync } from 'expo-sharing'
import { Platform } from 'react-native'

export async function readCopy(uri_fromCache_api: string) {
  const copy_fromCache_api = new File(uri_fromCache_api)
  try {
    return await copy_fromCache_api.bytes()
  } finally {
    copy_fromCache_api.delete()
  }
}
export async function keepPdf(
  bytes_fromReport_api: Uint8Array,
  name_fromReport_api: string,
) {
  const file_fromDevice_api = new File(Paths.document, name_fromReport_api)
  file_fromDevice_api.create()
  await file_fromDevice_api.write(bytes_fromReport_api)
  if (file_fromDevice_api.size !== bytes_fromReport_api.byteLength)
    throw Error('Could not save the complete PDF on this device.')
}
export function removePendingPdf(name_fromJournal_api: string) {
  return Promise.resolve().then(() => {
    const file_fromDevice_api = new File(Paths.document, name_fromJournal_api)
    if (file_fromDevice_api.exists) file_fromDevice_api.delete()
  })
}
async function cachePdf(bytes_fromReport_api: Uint8Array, name_fromReport_api: string) {
  const file_fromDevice_api = new File(Paths.cache, name_fromReport_api)
  file_fromDevice_api.create({ overwrite: true })
  await file_fromDevice_api.write(bytes_fromReport_api)
  return file_fromDevice_api
}
async function openPdf(bytes_fromReport_api: Uint8Array, name_fromReport_api: string) {
  const file_fromDevice_api = await cachePdf(bytes_fromReport_api, name_fromReport_api)
  if (Platform.OS === 'android' && !(await file_fromDevice_api.canPreview())) {
    await printAsync({ uri: file_fromDevice_api.uri })
  } else {
    await file_fromDevice_api.preview({ mimeType: 'application/pdf' })
  }
}
export async function sharePdf(
  bytes_fromReport_api: Uint8Array,
  name_fromReport_api: string,
) {
  const file_fromDevice_api = await cachePdf(bytes_fromReport_api, name_fromReport_api)
  await shareAsync(file_fromDevice_api.uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
  })
}
export function usePdfViewer() {
  return { open: openPdf, pages: null }
}
