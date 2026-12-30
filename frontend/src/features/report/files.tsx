import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { View } from 'react-native'

import { useRecord } from '@/features/visit'
import { Button, Copy, ui } from '@/shared/ui'

import { reportFiles } from './api'
import { readArchivedReport } from './archive'
import { sharePdf, usePdfViewer } from './device'

export function ReportFiles({
  filename: name_fromProps_component,
}: {
  filename: string
}) {
  const { visit: visit_fromHook_component } = useRecord()
  const viewer_fromDevice_component = usePdfViewer()
  const [files_fromState_component, setFiles_fromState_component] =
    useState<Awaited<ReturnType<typeof reportFiles>>>()
  const [error_fromState_component, setError_fromState_component] = useState('')
  const [busy_fromState_component, setBusy_fromState_component] = useState(false)
  useFocusEffect(
    useCallback(() => {
      let active_fromView_component = true
      void reportFiles(visit_fromHook_component)
        .then((files_fromServer_component) => {
          if (active_fromView_component)
            setFiles_fromState_component(files_fromServer_component)
        })
        .catch(() => {
          if (active_fromView_component)
            setError_fromState_component('Could not check for saved PDFs.')
        })
      return () => {
        active_fromView_component = false
      }
    }, [visit_fromHook_component]),
  )
  async function retrieve(
    path_fromFile_component: string,
    share_fromButton_component: boolean,
  ) {
    setBusy_fromState_component(true)
    setError_fromState_component('')
    try {
      const bytes_fromServer_component = await readArchivedReport(path_fromFile_component)
      const deliver_fromChoice_component = share_fromButton_component
        ? sharePdf
        : viewer_fromDevice_component.open
      await deliver_fromChoice_component(
        bytes_fromServer_component,
        name_fromProps_component,
      )
    } catch {
      setError_fromState_component(
        'Could not open the saved PDF. Check your connection and try again.',
      )
    } finally {
      setBusy_fromState_component(false)
    }
  }
  return (
    <View style={ui.stack}>
      {viewer_fromDevice_component.pages}
      {!!error_fromState_component && <Copy>{error_fromState_component}</Copy>}
      {!files_fromState_component &&
        (error_fromState_component ? (
          <Button
            title="Retry"
            onPress={() => {
              setError_fromState_component('')
              void reportFiles(visit_fromHook_component)
                .then(setFiles_fromState_component)
                .catch(() => {
                  setError_fromState_component('Could not check for saved PDFs.')
                })
            }}
          />
        ) : (
          <Copy>Looking for saved PDFs…</Copy>
        ))}
      {files_fromState_component?.length === 0 && (
        <Copy kind="caption">No PDF was saved for this visit.</Copy>
      )}
      {files_fromState_component?.map((file_fromList_component) => (
        <View key={file_fromList_component.path} style={ui.stack}>
          <Copy kind="label">{file_fromList_component.name}</Copy>
          <Button
            primary
            title="Open PDF"
            disabled={busy_fromState_component}
            onPress={() => void retrieve(file_fromList_component.path, false)}
          />
          <Button
            title="Save or share PDF"
            disabled={busy_fromState_component}
            onPress={() => void retrieve(file_fromList_component.path, true)}
          />
        </View>
      ))}
    </View>
  )
}
