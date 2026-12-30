export type ThemeState = {
  isDarkModeEnabled: boolean
}

export type ThemeStateUpdater = (
  theme_calculateNext_store: (theme_fromZustand_store: ThemeState) => ThemeState,
) => void

export function createThemeSlice(): ThemeState {
  return { isDarkModeEnabled: false }
}

export function toggleDarkMode(themeUpdate_fromInjection_store: ThemeStateUpdater) {
  themeUpdate_fromInjection_store(({ isDarkModeEnabled: darkMode_fromZustand_store }) => {
    const darkMode_calculateNext_store = !darkMode_fromZustand_store
    return { isDarkModeEnabled: darkMode_calculateNext_store }
  })
}
