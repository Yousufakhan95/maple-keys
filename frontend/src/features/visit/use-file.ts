import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'

import { readFile, releaseFile } from './files'

export function useFile(file_fromInput_component: string) {
  const [source_fromState_component, setSource_fromState_component] = useState<
    string | null
  >()
  useFocusEffect(
    useCallback(() => {
      if (/^https?:/.test(file_fromInput_component)) return
      let active_fromView_component = true
      let url_fromStorage_component: string | null = null
      void readFile(file_fromInput_component)
        .then((uri_fromStorage_component) => {
          if (active_fromView_component) {
            url_fromStorage_component = uri_fromStorage_component
            setSource_fromState_component(uri_fromStorage_component)
          } else if (uri_fromStorage_component) releaseFile(uri_fromStorage_component)
        })
        .catch(() => {
          if (active_fromView_component) setSource_fromState_component(null)
        })
      return () => {
        active_fromView_component = false
        if (url_fromStorage_component) releaseFile(url_fromStorage_component)
      }
    }, [file_fromInput_component]),
  )
  return file_fromInput_component.startsWith('http:') ||
    file_fromInput_component.startsWith('https:')
    ? file_fromInput_component
    : source_fromState_component
}
