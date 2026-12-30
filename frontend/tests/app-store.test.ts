import { expect, test } from 'bun:test'

import { toggleDarkMode } from '../src/features/theme/theme-slice'
import { appStore, createAppStore } from '../src/store/app-store'

test('the theme action accepts an in-memory updater without Zustand or React', () => {
  let currentTheme = { isDarkModeEnabled: true }

  toggleDarkMode((transformTheme) => {
    currentTheme = transformTheme(currentTheme)
  })

  expect(currentTheme.isDarkModeEnabled).toBe(false)
})

test('each call updates only the supplied store', () => {
  const firstThemeStore = createAppStore()
  const secondThemeStore = createAppStore()
  const initialAppState = appStore.getState()

  toggleDarkMode(firstThemeStore.setState)
  expect(firstThemeStore.getState().isDarkModeEnabled).toBe(true)
  expect(secondThemeStore.getState().isDarkModeEnabled).toBe(false)

  toggleDarkMode(secondThemeStore.setState)
  toggleDarkMode(firstThemeStore.setState)
  expect(firstThemeStore.getState().isDarkModeEnabled).toBe(false)
  expect(secondThemeStore.getState().isDarkModeEnabled).toBe(true)
  expect(appStore.getState()).toBe(initialAppState)
})
