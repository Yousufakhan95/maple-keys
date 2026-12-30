import { ApiError } from '@/shared/api'

import { readCloseout } from '../report/api'
import { loadUnit, loadVisit } from './api'
import type { Ledger, Selection, Visit } from './visit-slice'

async function optionalVisit(
  selection_fromUnit_api: Selection,
  tenancy_fromHistory_api: string,
  type_fromHistory_api: Visit['type'],
  baseline_fromHistory_api: Visit | null,
) {
  try {
    return await loadVisit(
      selection_fromUnit_api,
      tenancy_fromHistory_api,
      type_fromHistory_api,
      baseline_fromHistory_api,
    )
  } catch (error_fromServer_api) {
    if (error_fromServer_api instanceof ApiError && error_fromServer_api.status === 404)
      return null
    throw error_fromServer_api
  }
}
export async function openUnit(
  selection_fromInput_api: Selection,
  previous_fromBook_api: Ledger,
): Promise<Ledger> {
  const unit_fromServer_api = await loadUnit(selection_fromInput_api)
  const history_fromServer_api: Ledger['history'] = []
  let baseline_fromServer_api: Visit | null = null
  let draft_fromServer_api: Visit | null = null
  let incomplete_fromHistory_api = false
  for (const tenancy_fromList_api of unit_fromServer_api.tenancies) {
    const original_fromServer_api = await optionalVisit(
      selection_fromInput_api,
      tenancy_fromList_api.id,
      'Move-in',
      null,
    )
    if (!original_fromServer_api) continue
    if (original_fromServer_api.status === 'draft') {
      if (unit_fromServer_api.incomingTenancyId === tenancy_fromList_api.id)
        draft_fromServer_api = original_fromServer_api
      continue
    }
    if (tenancy_fromList_api.id === unit_fromServer_api.outgoingTenancyId)
      baseline_fromServer_api = original_fromServer_api
    history_fromServer_api.push({
      visit: original_fromServer_api,
      confirmed: original_fromServer_api.date,
      originals: [],
    })
    const outgoing_fromServer_api = await optionalVisit(
      selection_fromInput_api,
      tenancy_fromList_api.id,
      'Move-out',
      original_fromServer_api,
    )
    if (!outgoing_fromServer_api) continue
    if (outgoing_fromServer_api.status === 'draft') {
      if (unit_fromServer_api.outgoingTenancyId === tenancy_fromList_api.id)
        draft_fromServer_api = outgoing_fromServer_api
      continue
    }
    const complete_fromServer_api = await readCloseout(outgoing_fromServer_api)
    if (
      !complete_fromServer_api &&
      unit_fromServer_api.outgoingTenancyId === tenancy_fromList_api.id
    )
      incomplete_fromHistory_api = true
    history_fromServer_api.push({
      visit: outgoing_fromServer_api,
      confirmed: outgoing_fromServer_api.date,
      originals: original_fromServer_api.photos,
    })
  }
  const local_fromBook_api = previous_fromBook_api.draft
  if (
    draft_fromServer_api &&
    local_fromBook_api &&
    local_fromBook_api.id === draft_fromServer_api.id &&
    local_fromBook_api.unit === selection_fromInput_api.unit &&
    local_fromBook_api.propertyId === selection_fromInput_api.propertyId
  ) {
    draft_fromServer_api.composer = local_fromBook_api.composer
    draft_fromServer_api.selected = local_fromBook_api.selected
    for (const [id_fromList_api, answer_fromList_api] of Object.entries(
      draft_fromServer_api.answers,
    )) {
      const decision_fromLocal_api = local_fromBook_api.answers[id_fromList_api]?.decision
      if (decision_fromLocal_api) answer_fromList_api.decision = decision_fromLocal_api
    }
  }
  return {
    ...previous_fromBook_api,
    selection: {
      propertyId: selection_fromInput_api.propertyId,
      unit: selection_fromInput_api.unit,
    },
    properties: previous_fromBook_api.properties.map((property_fromList_api) =>
      property_fromList_api.id === selection_fromInput_api.propertyId
        ? {
            ...property_fromList_api,
            units: {
              ...property_fromList_api.units,
              [selection_fromInput_api.unit]: unit_fromServer_api,
            },
          }
        : property_fromList_api,
    ),
    unit: unit_fromServer_api,
    baseline: baseline_fromServer_api,
    originals: baseline_fromServer_api?.photos ?? [],
    history: history_fromServer_api.reverse(),
    draft: draft_fromServer_api,
    pending: [],
    closing: incomplete_fromHistory_api,
    pdf: undefined,
  }
}
