import { json, request } from '@/shared/api'

import type { Answer } from '../visit/visit-slice'

export async function saveRating(
  path_fromInput_api: string,
  itemId_fromInput_api: number,
  condition_fromInput_api: Answer['condition'],
): Promise<void> {
  const body_fromCondition_api =
    condition_fromInput_api.status === 'rated'
      ? { rating: condition_fromInput_api.rating }
      : condition_fromInput_api.status === 'unchecked'
        ? { rating: null, uncheckedReason: condition_fromInput_api.reason }
        : { rating: null }
  await request(
    `${path_fromInput_api}/items/${String(itemId_fromInput_api)}`,
    json('PATCH', body_fromCondition_api),
  )
}
