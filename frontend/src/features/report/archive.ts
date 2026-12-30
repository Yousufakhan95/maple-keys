import { ApiError, request } from '@/shared/api'
import { appendUploadFile } from '@/shared/upload'

import { closeoutPath } from '../comparison/api'
import { checkVisit, loadVisit, visitPath } from '../visit/api'
import { readFile, releaseFile } from '../visit/files'
import type { Visit } from '../visit/visit-slice'
import { reportFiles } from './api'
import { reportFingerprint } from './model'

export async function verifyReport(
  visit_fromDraft_api: Visit,
  property_fromBook_api: string,
  fingerprint_fromPreview_api: string,
) {
  const original_fromServer_api =
    visit_fromDraft_api.type === 'Move-out'
      ? await loadVisit(
          visit_fromDraft_api,
          visit_fromDraft_api.tenancyId,
          'Move-in',
          null,
        )
      : null
  const current_fromServer_api = await checkVisit(
    visit_fromDraft_api,
    original_fromServer_api,
  )
  for (const [id_fromItem_api, answer_fromServer_api] of Object.entries(
    current_fromServer_api.answers,
  )) {
    answer_fromServer_api.decision =
      visit_fromDraft_api.answers[id_fromItem_api]?.decision
  }
  if (
    reportFingerprint(
      current_fromServer_api,
      original_fromServer_api?.photos ?? [],
      property_fromBook_api,
    ) !== fingerprint_fromPreview_api
  )
    throw Error(
      'The saved inspection differs from the preview. No PDF was archived. Reopen the unit to check the saved findings.',
    )
  return current_fromServer_api
}

export async function archiveReport(
  visit_fromInput_api: Visit,
  file_fromInput_api: string,
) {
  const reportPath_fromVisit_api =
    visit_fromInput_api.type === 'Move-out'
      ? closeoutPath(visit_fromInput_api)
      : visitPath(visit_fromInput_api)
  const pdfPath_fromVisit_api = reportPath_fromVisit_api + '/report.pdf'
  const existing_fromServer_api = (await reportFiles(visit_fromInput_api)).find(
    (entry_fromList_api) => entry_fromList_api.path === pdfPath_fromVisit_api,
  )
  if (existing_fromServer_api) {
    await readArchivedReport(pdfPath_fromVisit_api)
    return
  }
  const uri_fromStorage_api = await readFile(file_fromInput_api)
  if (!uri_fromStorage_api) throw Error('The saved PDF is unavailable on this device.')
  const formData_toServer_api = new FormData()
  try {
    await appendUploadFile(formData_toServer_api, uri_fromStorage_api, file_fromInput_api)
    try {
      await request(pdfPath_fromVisit_api, {
        method: 'PUT',
        body: formData_toServer_api,
      })
    } catch (error_fromUpload_api) {
      if (!(
        error_fromUpload_api instanceof ApiError && error_fromUpload_api.status === 409
      ))
        throw error_fromUpload_api
      const archived_fromServer_api = (await reportFiles(visit_fromInput_api)).find(
        (entry_fromList_api) => entry_fromList_api.path === pdfPath_fromVisit_api,
      )
      if (!archived_fromServer_api)
        throw Error('The server rejected the PDF archive, and no saved PDF was found.', {
          cause: error_fromUpload_api,
        })
    }
    await readArchivedReport(pdfPath_fromVisit_api)
  } finally {
    releaseFile(uri_fromStorage_api)
  }
}

export async function readArchivedReport(path_fromInput_api: string) {
  const response_fromServer_api = await request(path_fromInput_api)
  if (!response_fromServer_api.headers.get('content-type')?.includes('application/pdf'))
    throw Error('The archived file is not a PDF.')
  const bytes_fromServer_api = await response_fromServer_api.arrayBuffer()
  if (!bytes_fromServer_api.byteLength) throw Error('The archived PDF is empty.')
  return new Uint8Array(bytes_fromServer_api)
}
