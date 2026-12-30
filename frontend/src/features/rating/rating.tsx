import { View } from 'react-native'

import type { Answer, Rating } from '@/features/visit'
import { useBook, useRecord } from '@/features/visit'
import { Button, Copy, Field, Tap, ui } from '@/shared/ui'

import { meanings_fromDomain_component } from './condition'
export function RatingValue({
  rating: rating_fromProps_component,
}: {
  rating: Rating | null
}) {
  return (
    <Copy kind="strong">
      {rating_fromProps_component === null
        ? 'Unrated'
        : String(rating_fromProps_component) +
          ' / 5 · ' +
          (meanings_fromDomain_component[rating_fromProps_component - 1] ?? '')}
    </Copy>
  )
}
export function RatingControl() {
  const { visit: visit_fromHook_component } = useRecord()
  const { edit: edit_fromHook_component } = useBook()
  const itemId_fromVisit_component = visit_fromHook_component.selected
  const answer_fromVisit_component =
    visit_fromHook_component.answers[itemId_fromVisit_component]
  function updateRating(condition_fromInput_component: Answer['condition']) {
    void edit_fromHook_component((draft_fromStore_component) => {
      const answer_fromDraft_component =
        draft_fromStore_component.answers[itemId_fromVisit_component]
      if (!answer_fromDraft_component) return
      if (
        answer_fromDraft_component.decision &&
        answer_fromDraft_component.condition.rating !==
          condition_fromInput_component.rating
      )
        answer_fromDraft_component.decision.confirmed = false
      answer_fromDraft_component.condition = condition_fromInput_component
    })
  }
  const ratings_fromDomain_component: Rating[] = [1, 2, 3, 4, 5]
  return (
    <View style={ui.stack}>
      <View style={[ui.row, { justifyContent: 'space-between' }]}>
        <Copy kind="label">Current rating</Copy>
        {answer_fromVisit_component?.condition.status === 'rated' && (
          <Copy kind="strong">
            {
              meanings_fromDomain_component[
                answer_fromVisit_component.condition.rating - 1
              ]
            }
          </Copy>
        )}
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {ratings_fromDomain_component.map((rating_fromList_component) => {
          const selected_calculateRating_component =
            answer_fromVisit_component?.condition.rating === rating_fromList_component
          return (
            <Tap
              key={rating_fromList_component}
              flex
              selected={selected_calculateRating_component}
              label={
                'Rating ' +
                String(rating_fromList_component) +
                ', ' +
                (meanings_fromDomain_component[rating_fromList_component - 1] ?? '')
              }
              onPress={() => {
                updateRating({ status: 'rated', rating: rating_fromList_component })
              }}
            >
              <View
                style={{
                  borderWidth: 1,
                  minHeight: 52,
                  justifyContent: 'center',
                  backgroundColor: selected_calculateRating_component
                    ? '#141414'
                    : 'white',
                }}
              >
                <Copy kind="strong" inverse={selected_calculateRating_component} center>
                  {selected_calculateRating_component ? '✓ ' : ''}
                  {rating_fromList_component}
                </Copy>
              </View>
            </Tap>
          )
        })}
      </View>
      <View style={ui.row}>
        <View style={ui.fill}>
          <Button
            title="Not checked"
            selected={answer_fromVisit_component?.condition.status === 'unchecked'}
            onPress={() => {
              if (answer_fromVisit_component?.condition.status !== 'unchecked')
                updateRating({ status: 'unchecked', rating: null, reason: '' })
            }}
          />
        </View>
        {answer_fromVisit_component &&
          answer_fromVisit_component.condition.status !== 'pending' && (
            <Button
              link
              title="Clear rating"
              onPress={() => {
                updateRating({ status: 'pending', rating: null })
              }}
            />
          )}
      </View>
      {answer_fromVisit_component?.condition.status === 'unchecked' && (
        <Field
          accessibilityLabel="Reason for not checking"
          placeholder="Reason (optional)"
          value={answer_fromVisit_component.condition.reason}
          onChangeText={(reason_fromInput_component) => {
            updateRating({
              status: 'unchecked',
              rating: null,
              reason: reason_fromInput_component,
            })
          }}
        />
      )}
    </View>
  )
}
