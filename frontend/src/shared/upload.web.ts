export async function appendUploadFile(
  formData_fromInput_api: FormData,
  uri_fromInput_api: string,
  filename_fromInput_api: string,
): Promise<void> {
  if (!/^(blob:|data:)/.test(uri_fromInput_api))
    throw Error('Expected a local browser file')
  const response_fromLocal_api = await fetch(uri_fromInput_api)
  if (!response_fromLocal_api.ok) throw Error('Could not read the local file')
  const blob_fromLocal_api = await response_fromLocal_api.blob()
  if (!blob_fromLocal_api.size) throw Error('Empty local file')
  const contentType_fromBlob_api = blob_fromLocal_api.type.split(';')[0] ?? ''
  const limit_fromName_api = filename_fromInput_api.endsWith('.jpg')
    ? 12
    : filename_fromInput_api.endsWith('.pdf')
      ? 20
      : 64
  if (blob_fromLocal_api.size >= limit_fromName_api * 1024 * 1024)
    throw Error('File exceeds the upload limit. The original is saved on this device.')
  const filename_fromBlob_api = filenameForContentType(
    filename_fromInput_api,
    contentType_fromBlob_api,
  )
  formData_fromInput_api.append('file', blob_fromLocal_api, filename_fromBlob_api)
}

function filenameForContentType(
  filename_fromInput_api: string,
  contentType_fromInput_api: string,
): string {
  const extensions_fromContentType_api: Record<string, string> = {
    'application/pdf': 'pdf',
    'audio/mp4': 'm4a',
    'audio/mpeg': 'mp3',
    'audio/wav': 'wav',
    'audio/webm': 'webm',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
  }
  const extension_fromContentType_api =
    extensions_fromContentType_api[contentType_fromInput_api]
  if (!extension_fromContentType_api) return filename_fromInput_api
  const basename_fromFilename_api = filename_fromInput_api.replace(/\.[^/.]+$/, '')
  return `${basename_fromFilename_api}.${extension_fromContentType_api}`
}
