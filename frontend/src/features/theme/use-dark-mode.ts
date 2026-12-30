import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'

import { appState_fromZustand_store } from '@/store/app-store'

import type { ThemeState, ThemeStateUpdater } from './theme-slice'
import { toggleDarkMode } from './theme-slice'

type ReadonlyThemeStore = Pick<
  StoreApi<ThemeState>,
  'getState' | 'getInitialState' | 'subscribe'
>

export function useIsDarkModeEnabled(
  themeReader_fromInjection_component: ReadonlyThemeStore = appState_fromZustand_store,
) {
  return useStore(
    themeReader_fromInjection_component,
    (theme_fromZustand_store) => theme_fromZustand_store.isDarkModeEnabled,
  )
}

export function useDarkModeToggle(
  themeStore_fromInjection_component: ReadonlyThemeStore & {
    setState: ThemeStateUpdater
  } = appState_fromZustand_store,
) {
  const darkMode_fromStore_component = useIsDarkModeEnabled(
    themeStore_fromInjection_component,
  )

  function handleDarkModePress() {
    toggleDarkMode(themeStore_fromInjection_component.setState)
  }

  return { isDarkModeEnabled: darkMode_fromStore_component, handleDarkModePress }
}
