import { Pressable, StyleSheet, Text } from 'react-native'

import { useDarkModeToggle } from './use-dark-mode'

export function DarkModeToggleButton() {
  const {
    isDarkModeEnabled: darkMode_fromHook_component,
    handleDarkModePress: darkModeToggle_toStore_component,
  } = useDarkModeToggle()

  return (
    <Pressable
      accessibilityRole="button"
      onPress={darkModeToggle_toStore_component}
      style={darkModeToggle_fromStyleSheet_component.button}
    >
      <Text style={darkModeToggle_fromStyleSheet_component.label}>
        {darkMode_fromHook_component ? 'Use light mode' : 'Use dark mode'}
      </Text>
    </Pressable>
  )
}

const darkModeToggle_fromStyleSheet_component = StyleSheet.create({
  button: {
    borderRadius: 24,
    paddingVertical: 14,
    paddingHorizontal: 24,
    backgroundColor: '#2563eb',
  },
  label: { color: '#ffffff', fontWeight: '600', fontSize: 16 },
})
