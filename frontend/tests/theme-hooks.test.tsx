import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { createStore } from 'zustand/vanilla'

import {
  useDarkModeToggle,
  useIsDarkModeEnabled,
} from '../src/features/theme/use-dark-mode'

test('theme hooks can read different stores in one render without a provider', () => {
  const darkModeStore = createStore(() => ({ isDarkModeEnabled: true }))

  function ThemeStoreComparison() {
    const isAppDarkModeEnabled = useIsDarkModeEnabled()
    const { isDarkModeEnabled } = useDarkModeToggle(darkModeStore)
    return `${String(isAppDarkModeEnabled)} / ${String(isDarkModeEnabled)}`
  }

  expect(renderToStaticMarkup(<ThemeStoreComparison />)).toBe('false / true')
})
