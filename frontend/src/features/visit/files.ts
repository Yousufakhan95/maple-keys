import { File, Paths } from 'expo-file-system'
export async function saveFile(
  temporary_fromInput_api: string,
  file_fromInput_api: string,
) {
  const target_fromPath_api = new File(Paths.document, file_fromInput_api)
  const source_fromPath_api = new File(temporary_fromInput_api)
  if (!source_fromPath_api.exists || !source_fromPath_api.size)
    throw Error('Empty capture')
  const staging_fromPath_api = new File(Paths.document, file_fromInput_api + '.part')
  await source_fromPath_api.copy(staging_fromPath_api, { overwrite: true })
  if (staging_fromPath_api.size !== source_fromPath_api.size)
    throw Error('Incomplete copy')
  await staging_fromPath_api.move(target_fromPath_api, { overwrite: true })
}
export function readFile(file_fromInput_api: string) {
  const target_fromPath_api = new File(Paths.document, file_fromInput_api)
  return Promise.resolve(
    target_fromPath_api.exists && target_fromPath_api.size
      ? target_fromPath_api.uri
      : null,
  )
}
export function releaseFile(uri_fromInput_api: string) {
  if (uri_fromInput_api.startsWith('blob:')) URL.revokeObjectURL(uri_fromInput_api)
}

export function canRecover(temporary_fromInput_api: string) {
  return new File(temporary_fromInput_api).exists
}
