import { View } from 'react-native'

import { labels, useBook, useRecord } from '@/features/visit'
import { Button, Copy, ui } from '@/shared/ui'

import { classificationSuggestion, finding } from './finding'
export function Decision({
  itemId: id_fromProps_component,
  editable: editable_fromProps_component = false,
}: {
  itemId: number
  editable?: boolean
}) {
  const { visit: visit_fromHook_component, compare: compare_fromHook_component } =
    useRecord()
  const { edit: edit_fromHook_component } = useBook()
  if (!compare_fromHook_component) return null
  const result_fromVisit_component = finding(
    visit_fromHook_component,
    id_fromProps_component,
  )
  const answer_fromVisit_component =
    visit_fromHook_component.answers[id_fromProps_component]
  const suggestion_fromFinding_component = classificationSuggestion(
    visit_fromHook_component,
    id_fromProps_component,
  )
  return (
    <View style={ui.stack}>
      <Copy kind="strong">{result_fromVisit_component.change}</Copy>
      {answer_fromVisit_component?.recordedDecision && (
        <Copy>Manager decision · {answer_fromVisit_component.recordedDecision}</Copy>
      )}
      {editable_fromProps_component &&
        answer_fromVisit_component?.decision &&
        !answer_fromVisit_component.decision.confirmed && (
          <Copy>Rating changed. The previous decision no longer applies.</Copy>
        )}
      {editable_fromProps_component && result_fromVisit_component.change === 'Worse' ? (
        <>
          {suggestion_fromFinding_component && (
            <View style={ui.wash}>
              <Copy kind="label">
                AI suggestion · {suggestion_fromFinding_component.source}
              </Copy>
              <Copy kind="strong">{suggestion_fromFinding_component.label}</Copy>
              <Copy>{suggestion_fromFinding_component.reason}</Copy>
            </View>
          )}
          <Copy kind="label">Manager decision</Copy>
          <Copy kind="caption">
            {suggestion_fromFinding_component
              ? 'Confirm the suggestion or choose another label.'
              : 'Review the evidence and choose a label.'}
          </Copy>
          {labels.map((label_fromList_component) => (
            <Button
              key={label_fromList_component}
              title={label_fromList_component}
              selected={result_fromVisit_component.approved === label_fromList_component}
              onPress={() =>
                void edit_fromHook_component((draft_fromStore_component) => {
                  const answer_fromDraft_component =
                    draft_fromStore_component.answers[id_fromProps_component]
                  if (
                    answer_fromDraft_component &&
                    result_fromVisit_component.current &&
                    result_fromVisit_component.previous
                  )
                    answer_fromDraft_component.decision = {
                      label: label_fromList_component,
                      original: result_fromVisit_component.previous,
                      rating: result_fromVisit_component.current,
                      confirmed: true,
                    }
                })
              }
            />
          ))}
        </>
      ) : (
        result_fromVisit_component.approved && (
          <Copy>Manager decision · {result_fromVisit_component.approved}</Copy>
        )
      )}
    </View>
  )
}
