import { StatusBar } from 'expo-status-bar'
import { StyleSheet, Text } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { DarkModeToggleButton, useIsDarkModeEnabled } from '@/features/theme'

export function HomePage() {
  const darkMode_fromStore_page = useIsDarkModeEnabled()

  return (
    <SafeAreaView
      style={[
        home_fromStyleSheet_page.screen,
        darkMode_fromStore_page && home_fromStyleSheet_page.darkModeScreen,
      ]}
    >
      <StatusBar style={darkMode_fromStore_page ? 'light' : 'dark'} />
      <Text accessible={false} style={home_fromStyleSheet_page.brandMark}>
        MK
      </Text>
      <Text
        accessibilityRole="header"
        style={[
          home_fromStyleSheet_page.title,
          darkMode_fromStore_page && home_fromStyleSheet_page.darkModeTitle,
        ]}
      >
        Maple Keys
      </Text>
      <DarkModeToggleButton />
    </SafeAreaView>
  )
}

const home_fromStyleSheet_page = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    gap: 20,
  },
  darkModeScreen: { backgroundColor: '#0f172a' },
  brandMark: {
    backgroundColor: '#2563eb',
    color: '#ffffff',
    borderRadius: 20,
    overflow: 'hidden',
    fontSize: 32,
    fontWeight: '700',
    padding: 18,
  },
  title: { fontSize: 36, fontWeight: '700', color: '#0f172a' },
  darkModeTitle: { color: '#f8fafc' },
})
