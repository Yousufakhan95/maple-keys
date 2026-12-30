import { get, set } from 'idb-keyval'
export async function saveFile(
  temporary_fromInput_api: string,
  file_fromInput_api: string,
) {
  if (!/^(blob:|data:)/.test(temporary_fromInput_api)) throw Error('Local files only')
  const blob_fromSource_api = await (await fetch(temporary_fromInput_api)).blob()
  if (!blob_fromSource_api.size) throw Error('Empty capture')
  await set(file_fromInput_api, blob_fromSource_api)
  URL.revokeObjectURL(temporary_fromInput_api)
}
export async function readFile(file_fromInput_api: string) {
  const blob_fromStorage_api = await get<Blob>(file_fromInput_api)
  return blob_fromStorage_api?.size ? URL.createObjectURL(blob_fromStorage_api) : null
}
export function releaseFile(uri_fromInput_api: string) {
  URL.revokeObjectURL(uri_fromInput_api)
}

export function canRecover(temporary_fromInput_api: string) {
  return temporary_fromInput_api.startsWith('data:')
}
