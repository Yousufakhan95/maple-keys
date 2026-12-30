import type { Answer } from '../visit/visit-slice'
export const meanings_fromDomain_component = [
  'Unsafe',
  'Poor',
  'Fair',
  'Good',
  'Excellent',
]
export function conditionText(answer_fromInput_component: Answer | undefined) {
  const condition_fromAnswer_component = answer_fromInput_component?.condition
  if (condition_fromAnswer_component?.status === 'unchecked')
    return (
      'Not checked' +
      (condition_fromAnswer_component.reason
        ? ' · ' + condition_fromAnswer_component.reason
        : '')
    )
  return condition_fromAnswer_component?.rating
    ? String(condition_fromAnswer_component.rating) +
        ' / 5 · ' +
        (meanings_fromDomain_component[condition_fromAnswer_component.rating - 1] ?? '')
    : 'Pending'
}
