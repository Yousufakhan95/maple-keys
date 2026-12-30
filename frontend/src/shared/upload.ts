import { File } from 'expo-file-system'

export function appendUploadFile(
  formData_fromInput_api: FormData,
  uri_fromInput_api: string,
  filename_fromInput_api: string,
): Promise<void> {
  if (!/^(file|content):\/\//.test(uri_fromInput_api))
    throw Error('Expected a local device file')
  const file_fromDevice_api = new File(uri_fromInput_api)
  if (!file_fromDevice_api.exists || !file_fromDevice_api.size)
    throw Error('Empty local file')
  const limit_fromName_api = filename_fromInput_api.endsWith('.jpg')
    ? 12
    : filename_fromInput_api.endsWith('.pdf')
      ? 20
      : 64
  if (file_fromDevice_api.size >= limit_fromName_api * 1024 * 1024)
    throw Error('File exceeds the upload limit. The original is saved on this device.')
  formData_fromInput_api.append('file', file_fromDevice_api, filename_fromInput_api)
  return Promise.resolve()
}
