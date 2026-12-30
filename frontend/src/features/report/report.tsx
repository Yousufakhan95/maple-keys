import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'

import { ItemEditor, outstanding } from '@/features/checklist'
import { NoteList } from '@/features/notes'
import { Photos } from '@/features/photos'
import { Recordings } from '@/features/recording'
import { Header, SaveStatus, uid, useBook, useRecord } from '@/features/visit'
import { Button, Copy, dateLabel, ui } from '@/shared/ui'

import { usePdfViewer } from './device'
import { ReportFiles } from './files'
import { generatePdf } from './generate'
import type { ReportItem } from './model'
import { reportFingerprint, reportModel } from './model'
export function History() {
  const { book: book_fromHook_component } = useBook()
  const router_fromHook_component = useRouter()
  return (
    <View style={ui.stack}>
      <Copy kind="heading">Reports</Copy>
      {book_fromHook_component.history.length ? (
        book_fromHook_component.history.map((report_fromList_component) => (
          <Button
            key={report_fromList_component.visit.id}
            title={
              report_fromList_component.visit.type +
              ' · ' +
              report_fromList_component.visit.tenancyId +
              ' · ' +
              dateLabel(report_fromList_component.confirmed)
            }
            onPress={() => {
              router_fromHook_component.push({
                pathname: '/report',
                params: { history: report_fromList_component.visit.id },
              })
            }}
          />
        ))
      ) : (
        <Copy kind="caption">No confirmed reports yet.</Copy>
      )}
    </View>
  )
}
function useReport() {
  const record_fromHook_component = useRecord()
  const { visit: visit_fromRecord_component, originals: originals_fromRecord_component } =
    record_fromHook_component
  const { book: book_fromHook_component } = useBook()
  const property_fromBook_component =
    book_fromHook_component.properties.find(
      (entry_fromList_component) =>
        entry_fromList_component.id === visit_fromRecord_component.propertyId,
    )?.name ?? visit_fromRecord_component.propertyId
  const model_fromVisit_component = reportModel(
    visit_fromRecord_component,
    originals_fromRecord_component,
    property_fromBook_component,
  )
  return {
    ...record_fromHook_component,
    report: model_fromVisit_component,
    ...outstanding(visit_fromRecord_component, originals_fromRecord_component),
    filename:
      [
        property_fromBook_component,
        visit_fromRecord_component.unit,
        visit_fromRecord_component.tenancyId,
        visit_fromRecord_component.type,
        visit_fromRecord_component.date,
      ]
        .join('-')
        .replace(/[^a-zA-Z0-9-]+/g, '-')
        .slice(0, 150) + '.pdf',
  }
}

function Finding({ item: item_fromProps_component }: { item: ReportItem }) {
  const { visit: visit_fromHook_component, originals: originals_fromHook_component } =
    useRecord()
  const previous_fromItem_component = item_fromProps_component.previous
  return (
    <View style={ui.rule}>
      <Copy kind="strong">{item_fromProps_component.name}</Copy>
      {!!item_fromProps_component.age && (
        <Copy kind="caption">Age at move-in · {item_fromProps_component.age}</Copy>
      )}
      {previous_fromItem_component && (
        <View style={ui.stack}>
          <Copy kind="label">Move-in</Copy>
          <Copy>{previous_fromItem_component.condition}</Copy>
          {!!previous_fromItem_component.notes.length && (
            <Copy>{previous_fromItem_component.notes.join('\n')}</Copy>
          )}
        </View>
      )}
      <Copy kind="label">{visit_fromHook_component.type}</Copy>
      <Copy>{item_fromProps_component.current.condition}</Copy>
      {!!item_fromProps_component.current.notes.length && (
        <Copy>{item_fromProps_component.current.notes.join('\n')}</Copy>
      )}
      {previous_fromItem_component && (
        <Copy kind="strong">
          {item_fromProps_component.change}
          {item_fromProps_component.approved
            ? ' · ' + item_fromProps_component.approved
            : ''}
        </Copy>
      )}
      {!!visit_fromHook_component.answers[item_fromProps_component.id]
        ?.recordedDecision && (
        <Copy>
          Manager decision ·{' '}
          {
            visit_fromHook_component.answers[item_fromProps_component.id]
              ?.recordedDecision
          }
        </Copy>
      )}
      {previous_fromItem_component && (
        <Photos
          itemId={item_fromProps_component.id}
          historical
          photos={originals_fromHook_component}
        />
      )}
      <Photos
        itemId={item_fromProps_component.id}
        visitType={visit_fromHook_component.type}
        photos={visit_fromHook_component.photos}
      />
    </View>
  )
}

function Readiness() {
  const {
    report: report_fromHook_component,
    pending: pending_fromHook_component,
    decisions: decisions_fromHook_component,
    evidence: evidence_fromHook_component,
    affected: affected_fromHook_component,
    visit: visit_fromHook_component,
  } = useReport()
  const { edit: edit_fromHook_component } = useBook()
  const [open_fromState_component, setOpen_fromState_component] = useState(false)
  const pairs_fromVisit_component = report_fromHook_component.items.filter(
    (item_fromList_component) =>
      item_fromList_component.previous?.photos.length &&
      item_fromList_component.current.photos.length,
  ).length
  return (
    <View style={ui.stack}>
      <Copy kind="strong">
        Pending items · {pending_fromHook_component}
        {'\n'}
        Decisions needed · {decisions_fromHook_component}
        {'\n'}
        Unsaved evidence · {evidence_fromHook_component}
      </Copy>
      {visit_fromHook_component.composer && (
        <Copy>Resume the draft note to save or cancel it.</Copy>
      )}
      {report_fromHook_component.baselineDate && pairs_fromVisit_component < 3 && (
        <Copy kind="caption">
          Demo needs paired photos for three items. {pairs_fromVisit_component} of 3
          ready. You can still save this inspection.
        </Copy>
      )}
      {report_fromHook_component.baselineDate && (
        <Copy kind="caption">
          Condition classifications stay on this device until you confirm.
        </Copy>
      )}
      {report_fromHook_component.items
        .filter((item_fromList_component) =>
          affected_fromHook_component.has(item_fromList_component.id),
        )
        .map((item_fromList_component) => (
          <Button
            key={item_fromList_component.id}
            title={item_fromList_component.room + ' · ' + item_fromList_component.name}
            onPress={() => {
              void edit_fromHook_component((draft_fromStore_component) => {
                draft_fromStore_component.selected = item_fromList_component.id
              })
              setOpen_fromState_component(true)
            }}
          />
        ))}
      {open_fromState_component && (
        <ItemEditor
          review
          close={() => {
            setOpen_fromState_component(false)
          }}
        />
      )}
    </View>
  )
}

export function Document() {
  const {
    report: report_fromHook_component,
    confirmed: confirmed_fromHook_component,
    visit: visit_fromHook_component,
    filename: filename_fromHook_component,
  } = useReport()
  return (
    <>
      <Header
        back={confirmed_fromHook_component ? '/unit' : '/review'}
        label={confirmed_fromHook_component ? 'Confirmed report' : 'Report preview'}
      />
      <View style={ui.stack}>
        <Copy kind="label">
          {report_fromHook_component.property} · Unit {report_fromHook_component.unit}
        </Copy>
        <Copy kind="title">
          {report_fromHook_component.baselineDate
            ? 'Move-in and move-out inspection'
            : 'Move-in inspection'}
        </Copy>
        <Copy>Tenancy {report_fromHook_component.tenancy}</Copy>
        {!!visit_fromHook_component.closeoutWarning && (
          <Copy>{visit_fromHook_component.closeoutWarning}</Copy>
        )}
        {report_fromHook_component.baselineDate && (
          <Copy>Move-in · {report_fromHook_component.baselineDate}</Copy>
        )}
        <Copy>
          {report_fromHook_component.type} · {report_fromHook_component.date}
        </Copy>
        {report_fromHook_component.baselineDate && (
          <Copy>
            {Object.entries(report_fromHook_component.counts)
              .map(
                ([change_fromCounts_component, count_fromCounts_component]) =>
                  String(count_fromCounts_component) +
                  ' ' +
                  change_fromCounts_component.toLowerCase(),
              )
              .join(' · ')}
          </Copy>
        )}
        {confirmed_fromHook_component && (
          <Copy kind="caption">
            Final inspection · {dateLabel(confirmed_fromHook_component)}
          </Copy>
        )}
      </View>
      {confirmed_fromHook_component ? (
        <ReportFiles filename={filename_fromHook_component} />
      ) : (
        <Readiness />
      )}
      {report_fromHook_component.items.map(
        (item_fromList_component, index_fromList_component) => (
          <View key={item_fromList_component.id} style={ui.stack}>
            {report_fromHook_component.items[index_fromList_component - 1]?.room !==
              item_fromList_component.room && (
              <Copy kind="heading">{item_fromList_component.room}</Copy>
            )}
            <Finding item={item_fromList_component} />
          </View>
        ),
      )}
      <NoteList target="Report" editable={!confirmed_fromHook_component} />
      <Recordings />
    </>
  )
}

export function ReportActions() {
  const {
    visit: visit_fromHook_component,
    confirmed: confirmed_fromHook_component,
    report: report_fromHook_component,
    originals: originals_fromHook_component,
    filename: filename_fromHook_component,
    pending: pending_fromHook_component,
    decisions: decisions_fromHook_component,
    evidence: evidence_fromHook_component,
  } = useReport()
  const {
    book: book_fromHook_component,
    confirm: confirm_fromHook_component,
    status: status_fromHook_component,
  } = useBook()
  const router_fromHook_component = useRouter()
  const viewer_fromDevice_component = usePdfViewer()
  const [preview_fromState_component, setPreview_fromState_component] = useState<{
    bytes: Uint8Array
    book: typeof book_fromHook_component
  }>()
  const [busy_fromState_component, setBusy_fromState_component] = useState(false)
  const [error_fromState_component, setError_fromState_component] = useState('')
  if (confirmed_fromHook_component)
    return (
      <Button
        title="Back to unit"
        onPress={() => {
          router_fromHook_component.replace('/unit')
        }}
      />
    )
  const ready_fromVisit_component =
    !pending_fromHook_component &&
    !decisions_fromHook_component &&
    !evidence_fromHook_component &&
    !visit_fromHook_component.composer &&
    !book_fromHook_component.pending.length &&
    status_fromHook_component === 'Synced' &&
    (visit_fromHook_component.type === 'Move-in' ||
      !!report_fromHook_component.baselineDate)
  const bytes_fromPreview_component =
    preview_fromState_component?.book === book_fromHook_component
      ? preview_fromState_component.bytes
      : undefined
  async function preview() {
    setBusy_fromState_component(true)
    setError_fromState_component('')
    try {
      const bytes_fromPdf_component =
        bytes_fromPreview_component ?? (await generatePdf(report_fromHook_component))
      await viewer_fromDevice_component.open(
        bytes_fromPdf_component,
        'Preview-' + filename_fromHook_component,
      )
      setPreview_fromState_component({
        bytes: bytes_fromPdf_component,
        book: book_fromHook_component,
      })
    } catch (error_fromPdf_component) {
      setError_fromState_component(
        error_fromPdf_component instanceof Error
          ? error_fromPdf_component.message
          : 'Could not build this PDF. Try again.',
      )
    } finally {
      setBusy_fromState_component(false)
    }
  }
  async function confirm() {
    if (
      !bytes_fromPreview_component ||
      !ready_fromVisit_component ||
      busy_fromState_component
    )
      return
    setBusy_fromState_component(true)
    setError_fromState_component('')
    try {
      const saved_fromVisit_component = await confirm_fromHook_component({
        file: 'pending-' + uid() + '-' + filename_fromHook_component,
        bytes: bytes_fromPreview_component,
        fingerprint: reportFingerprint(
          visit_fromHook_component,
          originals_fromHook_component,
          report_fromHook_component.property,
        ),
      })
      if (!saved_fromVisit_component) setPreview_fromState_component(undefined)
    } finally {
      setBusy_fromState_component(false)
    }
  }
  return (
    <>
      {viewer_fromDevice_component.pages}
      <SaveStatus />
      {!!error_fromState_component && <Copy>{error_fromState_component}</Copy>}
      {bytes_fromPreview_component && (
        <>
          <Copy kind="caption">
            Confirmation locks this inspection. The final PDF cannot be replaced.
          </Copy>
          <Button
            primary
            title="Confirm and save PDF"
            disabled={!ready_fromVisit_component || busy_fromState_component}
            onPress={() => void confirm()}
          />
        </>
      )}
      <Button
        primary={!bytes_fromPreview_component}
        title={
          busy_fromState_component
            ? 'Preparing PDF…'
            : error_fromState_component
              ? 'Retry preview'
              : 'Preview PDF'
        }
        disabled={!ready_fromVisit_component || busy_fromState_component}
        onPress={() => void preview()}
      />
      <Button
        link
        title="Return to review"
        disabled={busy_fromState_component}
        onPress={() => {
          router_fromHook_component.replace('/review')
        }}
      />
    </>
  )
}
