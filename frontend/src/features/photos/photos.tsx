import { launchImageLibraryAsync } from 'expo-image-picker'
import { useState } from 'react'
import { Image, Platform, useWindowDimensions, View } from 'react-native'

import type { Photo } from '@/features/visit'
import { uid, useBook, useFile } from '@/features/visit'
import { Button, Copy, dateLabel, Sheet, Tap, ui } from '@/shared/ui'

export function usePhoto() {
  const { change: change_fromHook_component, persist: persist_fromHook_component } =
    useBook()
  return async function savePhoto(
    inspectionId_fromInput_component: string,
    itemId_fromInput_component: number,
    uri_fromInput_component: string,
    source_fromInput_component: Photo['source'],
  ) {
    const id_fromNew_component = uid()
    const created_fromClock_component = new Date().toISOString()
    const photo_fromNew_component: Photo = {
      id: id_fromNew_component,
      inspectionId: inspectionId_fromInput_component,
      itemId: itemId_fromInput_component,
      created: created_fromClock_component,
      source: source_fromInput_component,
      captured:
        source_fromInput_component === 'camera' ? created_fromClock_component : null,
      file: id_fromNew_component + '.jpg',
      temporary: uri_fromInput_component,
      state: 'saving',
    }
    await change_fromHook_component((book_fromDraft_component) => {
      const original_fromBook_component =
        book_fromDraft_component.draft?.baseline ?? book_fromDraft_component.baseline
      if (inspectionId_fromInput_component === original_fromBook_component?.id)
        book_fromDraft_component.originals.push(photo_fromNew_component)
      else if (book_fromDraft_component.draft?.id === inspectionId_fromInput_component)
        book_fromDraft_component.draft.photos.push(photo_fromNew_component)
    })
    return persist_fromHook_component(id_fromNew_component)
  }
}
function Picture({ photo: photo_fromProps_component }: { photo: Photo }) {
  const source_fromHook_component = useFile(photo_fromProps_component.file)
  const [full_fromState_component, setFull_fromState_component] = useState(false)
  const [broken_fromState_component, setBroken_fromState_component] = useState(false)
  const { height: height_fromWindow_component } = useWindowDimensions()
  if (!source_fromHook_component || broken_fromState_component)
    return (
      <Copy>
        {source_fromHook_component === undefined ? 'Loading photo…' : 'Photo unavailable'}
      </Copy>
    )
  return (
    <>
      <Tap
        label="View full photo"
        onPress={() => {
          setFull_fromState_component(true)
        }}
      >
        <Image
          resizeMode="contain"
          source={{ uri: source_fromHook_component }}
          style={{ width: '100%', height: 200 }}
          onError={() => {
            setBroken_fromState_component(true)
          }}
        />
      </Tap>
      {full_fromState_component && (
        <Sheet
          title="Photo evidence"
          close={() => {
            setFull_fromState_component(false)
          }}
        >
          <Image
            resizeMode="contain"
            source={{ uri: source_fromHook_component }}
            style={{ width: '100%', height: height_fromWindow_component * 0.7 }}
          />
        </Sheet>
      )}
    </>
  )
}
export function Photos({
  itemId: itemId_fromProps_component,
  visitType: visitType_fromProps_component,
  historical: historical_fromProps_component = false,
  attach: attach_fromProps_component = false,
  photos: photos_fromProps_component,
}: {
  itemId: number
  visitType?: 'Move-in' | 'Move-out'
  historical?: boolean
  attach?: boolean
  photos: Photo[]
}) {
  const {
    book: book_fromHook_component,
    edit: edit_fromHook_component,
    cancelOriginal: cancelOriginal_fromHook_component,
    status: status_fromHook_component,
  } = useBook()
  const savePhoto_fromHook_component = usePhoto()
  const [message_fromState_component, setMessage_fromState_component] = useState('')
  const [pendingUri_fromState_component, setPendingUri_fromState_component] = useState<
    string | null
  >(null)
  const list_calculateItem_component = photos_fromProps_component.filter(
    (photo_fromList_component) =>
      photo_fromList_component.itemId === itemId_fromProps_component,
  )
  const unsent_fromList_component = list_calculateItem_component.find(
    (photo_fromList_component) => !photo_fromList_component.serverId,
  )
  const title_calculateType_component = historical_fromProps_component
    ? 'Move-in'
    : (visitType_fromProps_component ?? book_fromHook_component.draft?.type ?? 'Move-out')
  const original_fromBook_component =
    book_fromHook_component.draft?.baseline ?? book_fromHook_component.baseline
  async function pickPhoto() {
    const id_fromVisit_component = historical_fromProps_component
      ? original_fromBook_component?.id
      : book_fromHook_component.draft?.id
    if (!id_fromVisit_component) return
    try {
      setMessage_fromState_component('')
      const result_fromPicker_component = await launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 1,
      })
      const image_fromPicker_component = result_fromPicker_component.assets?.[0]
      if (!image_fromPicker_component) return
      const uri_fromPicker_component =
        Platform.OS === 'web' && image_fromPicker_component.file
          ? URL.createObjectURL(image_fromPicker_component.file)
          : image_fromPicker_component.uri
      if (historical_fromProps_component)
        setPendingUri_fromState_component(uri_fromPicker_component)
      else
        await savePhoto_fromHook_component(
          id_fromVisit_component,
          itemId_fromProps_component,
          uri_fromPicker_component,
          'library',
        )
    } catch {
      setMessage_fromState_component('Could not attach this photo. Try again.')
    }
  }
  async function confirmOriginal() {
    if (!pendingUri_fromState_component || !original_fromBook_component) return
    try {
      await savePhoto_fromHook_component(
        original_fromBook_component.id,
        itemId_fromProps_component,
        pendingUri_fromState_component,
        'library',
      )
      setPendingUri_fromState_component(null)
    } catch {
      setMessage_fromState_component('Could not attach this photo. Try again.')
    }
  }
  function discardOriginal() {
    if (pendingUri_fromState_component && Platform.OS === 'web')
      URL.revokeObjectURL(pendingUri_fromState_component)
    setPendingUri_fromState_component(null)
  }
  return (
    <View style={ui.stack}>
      {!list_calculateItem_component.length && (
        <View style={ui.wash}>
          <Copy kind="caption">
            No {title_calculateType_component.toLowerCase()} photo
          </Copy>
        </View>
      )}
      {list_calculateItem_component.map((photo_fromList_component) => (
        <View style={ui.stack} key={photo_fromList_component.id}>
          <Copy kind="caption">
            {title_calculateType_component} ·{' '}
            {photo_fromList_component.captured
              ? 'Taken ' + dateLabel(photo_fromList_component.captured)
              : photo_fromList_component.created
                ? 'Attached ' +
                  dateLabel(photo_fromList_component.created) +
                  ' · Capture date unknown'
                : 'Capture date unknown'}
          </Copy>
          {photo_fromList_component.state === 'saved' ||
          photo_fromList_component.state === 'recovered' ? (
            <Picture photo={photo_fromList_component} />
          ) : (
            <Copy>
              {photo_fromList_component.state === 'saving'
                ? 'Saving photo…'
                : 'Photo ' + photo_fromList_component.state}
            </Copy>
          )}
          {attach_fromProps_component &&
            !historical_fromProps_component &&
            book_fromHook_component.draft?.id ===
              photo_fromList_component.inspectionId && (
              <Button
                link
                title="Remove photo"
                onPress={() => {
                  void edit_fromHook_component((visit_fromDraft_component) => {
                    const index_calculatePhoto_component =
                      visit_fromDraft_component.photos.findIndex(
                        (entry_fromList_component) =>
                          entry_fromList_component.id === photo_fromList_component.id,
                      )
                    if (index_calculatePhoto_component >= 0)
                      visit_fromDraft_component.photos.splice(
                        index_calculatePhoto_component,
                        1,
                      )
                  })
                }}
              />
            )}
        </View>
      ))}
      {attach_fromProps_component && (
        <>
          {historical_fromProps_component && list_calculateItem_component.length > 0 ? (
            unsent_fromList_component ? (
              <>
                <Copy kind="caption">
                  Waiting for confirmation from the server. Uploaded originals are
                  permanent.
                </Copy>
                {status_fromHook_component === 'Save failed' && (
                  <Button
                    link
                    title="Cancel if still unsent"
                    onPress={() =>
                      void cancelOriginal_fromHook_component(unsent_fromList_component)
                    }
                  />
                )}
              </>
            ) : (
              <Copy kind="caption">
                The move-in original is already attached and permanent.
              </Copy>
            )
          ) : (
            <>
              <Copy kind="caption">
                {historical_fromProps_component
                  ? 'Choose a genuine, permitted original for this item.'
                  : 'Use permitted photos without identifying details.'}
              </Copy>
              <Button
                title={
                  historical_fromProps_component ? 'Attach original' : 'Attach photo'
                }
                onPress={() => void pickPhoto()}
              />
            </>
          )}
        </>
      )}
      {!!message_fromState_component && <Copy>{message_fromState_component}</Copy>}
      {pendingUri_fromState_component && (
        <Sheet title="Confirm permanent original" close={discardOriginal}>
          <Image
            resizeMode="contain"
            source={{ uri: pendingUri_fromState_component }}
            style={{ width: '100%', height: 200 }}
          />
          <Copy>
            This photo becomes the permanent move-in original for this item and cannot be
            removed.
          </Copy>
          <Button
            primary
            title="Confirm and attach original"
            onPress={() => void confirmOriginal()}
          />
          <Button
            title="Choose another photo"
            onPress={() => {
              discardOriginal()
              void pickPhoto()
            }}
          />
        </Sheet>
      )}
    </View>
  )
}
