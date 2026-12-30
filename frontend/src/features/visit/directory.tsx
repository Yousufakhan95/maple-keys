import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { Button, Copy, dateLabel, Field, Tap, ui } from '@/shared/ui'

import { progress, SaveStatus, useBook } from './hooks'
import { nextVisit } from './records'

export function Directory() {
  const [query_fromState_component, setQuery_fromState_component] = useState('')
  const [open_fromState_component, setOpen_fromState_component] = useState('')
  const {
    book: book_fromHook_component,
    select: select_fromHook_component,
    legacy: legacy_fromHook_component,
    status: status_fromHook_component,
    error: error_fromHook_component,
  } = useBook()
  const router_fromHook_component = useRouter()
  const search_calculateQuery_component = query_fromState_component.trim().toLowerCase()
  const matches_calculateList_component = book_fromHook_component.properties.flatMap(
    (property_fromList_component) => {
      const units_calculateList_component = Object.entries(
        property_fromList_component.units,
      )
        .map(([key_fromList_component, unit_fromList_component]) => ({
          ...unit_fromList_component,
          key: key_fromList_component,
        }))
        .filter(
          (unit_fromList_component) =>
            property_fromList_component.name
              .toLowerCase()
              .includes(search_calculateQuery_component) ||
            unit_fromList_component.unitNumber.includes(search_calculateQuery_component),
        )
      return units_calculateList_component.length
        ? [{ ...property_fromList_component, units: units_calculateList_component }]
        : []
    },
  )
  return (
    <>
      <View style={[ui.stack, { paddingTop: 24 }]}>
        <Copy kind="label">Maple Keys / Inspections</Copy>
        <Copy kind="title">Properties</Copy>
      </View>
      <Field
        accessibilityLabel="Search by building or unit"
        placeholder="Building name or unit number"
        value={query_fromState_component}
        onChangeText={setQuery_fromState_component}
        returnKeyType="search"
      />
      <View>
        {!book_fromHook_component.properties.length ? (
          <Copy>No properties yet.</Copy>
        ) : !matches_calculateList_component.length ? (
          <Copy>No matching buildings or units.</Copy>
        ) : (
          matches_calculateList_component.map(
            (property_fromList_component, index_fromList_component) => {
              const expanded_calculateRow_component =
                open_fromState_component === property_fromList_component.id
              return (
                <View key={property_fromList_component.id} style={ui.rule}>
                  <Tap
                    onPress={() => {
                      setOpen_fromState_component(
                        expanded_calculateRow_component
                          ? ''
                          : property_fromList_component.id,
                      )
                    }}
                    selected={expanded_calculateRow_component}
                  >
                    <View style={ui.row}>
                      <Copy kind="caption">
                        {String(index_fromList_component + 1).padStart(2, '0')}
                      </Copy>
                      <View style={ui.fill}>
                        <Copy kind="room">{property_fromList_component.name}</Copy>
                        <Copy kind="caption">
                          {property_fromList_component.units.length}{' '}
                          {property_fromList_component.units.length === 1
                            ? 'unit'
                            : 'units'}
                        </Copy>
                      </View>
                      <Copy kind="heading">
                        {expanded_calculateRow_component ? '−' : '+'}
                      </Copy>
                    </View>
                  </Tap>
                  {expanded_calculateRow_component &&
                    property_fromList_component.units.map((unit_fromList_component) => (
                      <Tap
                        key={unit_fromList_component.key}
                        disabled={status_fromHook_component === 'Syncing'}
                        onPress={() => {
                          void select_fromHook_component({
                            propertyId: property_fromList_component.id,
                            unit: unit_fromList_component.key,
                          }).then((opened_fromServer_component) => {
                            if (opened_fromServer_component)
                              router_fromHook_component.push('/unit')
                          })
                        }}
                      >
                        <View style={[ui.wash, ui.row]}>
                          <View style={ui.fill}>
                            <Copy kind="strong">
                              Unit {unit_fromList_component.unitNumber}
                            </Copy>
                            <Copy>
                              {unit_fromList_component.occupancy === 'vacant'
                                ? 'Vacant'
                                : unit_fromList_component.occupancy}
                            </Copy>
                            <Copy kind="caption">
                              {unit_fromList_component.inspectionStatus.replaceAll(
                                '_',
                                ' ',
                              )}
                            </Copy>
                          </View>
                          <Copy kind="heading">›</Copy>
                        </View>
                      </Tap>
                    ))}
                </View>
              )
            },
          )
        )}
      </View>
      {!!error_fromHook_component && <Copy>{error_fromHook_component}</Copy>}
      {legacy_fromHook_component && (
        <Copy kind="caption">
          Earlier records remain on this device. Unsent edits stay with their original
          draft.
        </Copy>
      )}
    </>
  )
}
export function UnitSummary() {
  const {
    book: book_fromHook_component,
    discard: discard_fromHook_component,
    status: status_fromHook_component,
    start: start_fromHook_component,
  } = useBook()
  const [asking_fromState_component, setAsking_fromState_component] = useState(false)
  const router_fromHook_component = useRouter()
  const unit_fromBook_component = book_fromHook_component.unit
  const draft_fromBook_component = book_fromHook_component.draft
  const outgoing_fromUnit_component = unit_fromBook_component?.tenancies.find(
    (tenancy_fromList_component) =>
      tenancy_fromList_component.id === unit_fromBook_component.outgoingTenancyId,
  )
  const busy_fromStatus_component =
    status_fromHook_component === 'Syncing' || status_fromHook_component === 'Saving'
  return (
    <View style={ui.stack}>
      <Copy kind="label">
        {
          book_fromHook_component.properties.find(
            (property_fromList_component) =>
              property_fromList_component.id ===
              book_fromHook_component.selection?.propertyId,
          )?.name
        }
      </Copy>
      <Copy kind="title">Unit {unit_fromBook_component?.unitNumber}</Copy>
      <Copy kind="strong">
        {draft_fromBook_component
          ? draft_fromBook_component.type + ' draft'
          : unit_fromBook_component?.inspectionStatus.replaceAll('_', ' ')}{' '}
        · {unit_fromBook_component?.occupancy}
      </Copy>
      {book_fromHook_component.closing && (
        <Copy>
          Finish closeout on the device that confirmed this move-out before starting a new
          tenancy.
        </Copy>
      )}
      {outgoing_fromUnit_component &&
        !draft_fromBook_component &&
        nextVisit(book_fromHook_component) === 'Move-out' && (
          <>
            <Copy kind="caption">Tenancy {outgoing_fromUnit_component.id}</Copy>
            <Copy kind="caption">
              Move-in {dateLabel(outgoing_fromUnit_component.moveInDate)}
              {outgoing_fromUnit_component.moveOutDate
                ? ' · Move-out ' + dateLabel(outgoing_fromUnit_component.moveOutDate)
                : ''}
            </Copy>
          </>
        )}
      {draft_fromBook_component ? (
        <>
          <Copy kind="caption">
            {draft_fromBook_component.tenancyId} ·{' '}
            {dateLabel(draft_fromBook_component.date)}
          </Copy>
          <View style={[ui.row, { justifyContent: 'space-between' }]}>
            <Copy>
              {progress(draft_fromBook_component)} of{' '}
              {draft_fromBook_component.items.length} reviewed
            </Copy>
            {status_fromHook_component !== 'Save failed' && <SaveStatus />}
          </View>
          <Button
            title="Review draft"
            disabled={busy_fromStatus_component}
            onPress={() => {
              if (book_fromHook_component.pending.length)
                router_fromHook_component.replace('/review')
              else
                void start_fromHook_component().then((opened_fromServer_component) => {
                  if (opened_fromServer_component)
                    router_fromHook_component.replace('/review')
                })
            }}
          />
          {asking_fromState_component ? (
            <>
              <Copy>Delete this draft and all its notes and evidence permanently?</Copy>
              <Button
                title="Yes, discard draft"
                disabled={busy_fromStatus_component}
                onPress={() =>
                  void discard_fromHook_component().then(() => {
                    setAsking_fromState_component(false)
                  })
                }
              />
              <Button
                title="Keep draft"
                onPress={() => {
                  setAsking_fromState_component(false)
                }}
              />
            </>
          ) : (
            <Button
              link
              title="Discard draft"
              disabled={busy_fromStatus_component}
              onPress={() => {
                setAsking_fromState_component(true)
              }}
            />
          )}
        </>
      ) : (
        nextVisit(book_fromHook_component) === 'Move-in' && (
          <Copy>Start a new tenancy with a blank checklist.</Copy>
        )
      )}
      {(!draft_fromBook_component || status_fromHook_component === 'Save failed') && (
        <SaveStatus />
      )}
    </View>
  )
}
export function StartVisit({
  notesOnly: notesOnly_fromProps_component = false,
}: {
  notesOnly?: boolean
}) {
  const {
    book: book_fromHook_component,
    start: start_fromHook_component,
    status: status_fromHook_component,
    setInputs: setInputs_fromHook_component,
  } = useBook()
  const router_fromHook_component = useRouter()
  const type_fromBook_component = nextVisit(book_fromHook_component)
  if (!type_fromBook_component) return null
  function startVisit() {
    if (!type_fromBook_component) return
    if (notesOnly_fromProps_component)
      setInputs_fromHook_component({ camera: false, microphone: false })
    void start_fromHook_component().then((opened_fromServer_component) => {
      if (opened_fromServer_component) router_fromHook_component.replace('/walkthrough')
    })
  }
  return (
    <Button
      disabled={
        status_fromHook_component === 'Syncing' ||
        status_fromHook_component === 'Saving' ||
        !!book_fromHook_component.pending.length
      }
      primary={!notesOnly_fromProps_component}
      link={notesOnly_fromProps_component}
      title={
        notesOnly_fromProps_component
          ? 'Notes only'
          : (book_fromHook_component.draft ? 'Resume ' : 'Start ') +
            type_fromBook_component.toLowerCase()
      }
      onPress={startVisit}
    />
  )
}
