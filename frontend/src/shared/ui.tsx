import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular'
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium'
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold'
import { Newsreader_400Regular } from '@expo-google-fonts/newsreader/400Regular'
import { Newsreader_500Medium } from '@expo-google-fonts/newsreader/500Medium'
import { useFonts } from 'expo-font'
import { useFocusEffect } from 'expo-router'
import type { ReactNode, Ref } from 'react'
import { createContext, useCallback, useContext, useState } from 'react'
import type { ScrollViewInstance, TextInputProps } from 'react-native'
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
export function useTypography() {
  const [loaded_fromFonts_component, error_fromFonts_component] = useFonts({
    Figtree: Figtree_400Regular,
    Medium: Figtree_500Medium,
    Strong: Figtree_600SemiBold,
    Newsreader: Newsreader_400Regular,
    Room: Newsreader_500Medium,
  })
  return loaded_fromFonts_component || !!error_fromFonts_component
}
const type_fromDesign_component = StyleSheet.create({
  title: { fontFamily: 'Newsreader', fontSize: 36, lineHeight: 40, letterSpacing: -0.35 },
  heading: {
    fontFamily: 'Newsreader',
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.15,
  },
  room: { fontFamily: 'Room', fontSize: 23, lineHeight: 29 },
  body: { fontFamily: 'Figtree', fontSize: 16, lineHeight: 24 },
  strong: { fontFamily: 'Strong', fontSize: 16, lineHeight: 22 },
  caption: {
    fontFamily: 'Figtree',
    fontSize: 13,
    lineHeight: 19,
    letterSpacing: 0.1,
    color: '#555555',
  },
  label: {
    fontFamily: 'Medium',
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.75,
    textTransform: 'uppercase',
  },
  action: {
    fontFamily: 'Strong',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  status: {
    fontFamily: 'Strong',
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
})
type Content = { children: ReactNode }
export function Copy({
  children: content_fromProps_component,
  kind: kind_fromProps_component = 'body',
  inverse: inverse_fromProps_component,
  center: center_fromProps_component,
}: Content & {
  kind?: keyof typeof type_fromDesign_component
  inverse?: boolean
  center?: boolean
}) {
  return (
    <Text
      accessibilityRole={
        kind_fromProps_component === 'title' || kind_fromProps_component === 'heading'
          ? 'header'
          : undefined
      }
      style={[
        { color: '#141414', flexShrink: 1 },
        type_fromDesign_component[kind_fromProps_component],
        inverse_fromProps_component && { color: 'white' },
        center_fromProps_component && { textAlign: 'center' },
      ]}
    >
      {content_fromProps_component}
    </Text>
  )
}
export const layout_fromDesign_component = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stack: { gap: 12 },
  group: { gap: 28 },
  fill: { flex: 1 },
  paper: { backgroundColor: 'white', flex: 1 },
  rule: { borderTopColor: '#E2E2E2', borderTopWidth: 1, paddingVertical: 16, gap: 12 },
  current: { backgroundColor: '#C9F5DF' },
  wash: { backgroundColor: '#F4F4F4', padding: 16, gap: 8 },
})
export { layout_fromDesign_component as ui }
export function Tap({
  onPress: press_fromProps_component,
  children: content_fromProps_component,
  disabled: disabled_fromProps_component,
  selected: selected_fromProps_component,
  label: label_fromProps_component,
  flex: flex_fromProps_component,
}: Content & {
  onPress: () => void
  disabled?: boolean | undefined
  selected?: boolean | undefined
  label?: string | undefined
  flex?: boolean
}) {
  const [focus_fromState_component, setFocus_fromState_component] = useState(false)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label_fromProps_component}
      accessibilityState={{
        disabled: disabled_fromProps_component,
        selected: selected_fromProps_component,
      }}
      onFocus={() => {
        setFocus_fromState_component(true)
      }}
      onBlur={() => {
        setFocus_fromState_component(false)
      }}
      disabled={disabled_fromProps_component}
      onPress={press_fromProps_component}
      style={({ pressed: pressed_fromTouch_component }) => ({
        minHeight: 48,
        minWidth: 48,
        justifyContent: 'center',
        flex: flex_fromProps_component ? 1 : undefined,
        opacity: pressed_fromTouch_component
          ? 0.55
          : disabled_fromProps_component
            ? 0.6
            : 1,
        outlineWidth: focus_fromState_component ? 2 : 0,
        outlineColor: '#737373',
      })}
    >
      {content_fromProps_component}
    </Pressable>
  )
}
export function Button({
  title: title_fromProps_component,
  onPress: press_fromProps_component,
  primary: primary_fromProps_component,
  link: link_fromProps_component,
  disabled: disabled_fromProps_component,
  selected: selected_fromProps_component,
}: {
  title: string
  onPress: () => void
  primary?: boolean
  link?: boolean
  disabled?: boolean
  selected?: boolean
}) {
  const filled_calculateStyle_component =
    primary_fromProps_component || selected_fromProps_component
  return (
    <Tap
      onPress={press_fromProps_component}
      disabled={disabled_fromProps_component}
      selected={selected_fromProps_component}
    >
      <View
        style={{
          minHeight: link_fromProps_component ? 48 : 52,
          padding: 12,
          borderWidth: link_fromProps_component ? 0 : 1,
          backgroundColor: filled_calculateStyle_component ? '#141414' : 'white',
          justifyContent: 'center',
        }}
      >
        <Copy
          kind={primary_fromProps_component ? 'action' : 'strong'}
          inverse={!!filled_calculateStyle_component}
          center
        >
          <Text
            style={link_fromProps_component ? { textDecorationLine: 'underline' } : {}}
          >
            {selected_fromProps_component ? '✓ ' : ''}
            {title_fromProps_component}
          </Text>
        </Copy>
      </View>
    </Tap>
  )
}
export function Field(input_fromProps_component: TextInputProps) {
  const [focus_fromState_component, setFocus_fromState_component] = useState(false)
  return (
    <TextInput
      {...input_fromProps_component}
      placeholderTextColor="#555555"
      onFocus={() => {
        setFocus_fromState_component(true)
      }}
      onBlur={() => {
        setFocus_fromState_component(false)
      }}
      style={[
        type_fromDesign_component.body,
        {
          color: '#141414',
          borderColor: focus_fromState_component ? '#141414' : '#737373',
          borderWidth: focus_fromState_component ? 2 : 1,
          padding: focus_fromState_component ? 11 : 12,
          minHeight: input_fromProps_component.multiline ? 104 : 52,
          textAlignVertical: 'top',
        },
      ]}
    />
  )
}
function useInset() {
  return useWindowDimensions().width < 360 ? 16 : 20
}
export function Screen({
  children: content_fromProps_component,
  footer: footer_fromProps_component,
}: Content & { footer?: ReactNode }) {
  const inset_fromHook_component = useInset()
  return (
    <SafeAreaView style={layout_fromDesign_component.paper}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: inset_fromHook_component,
            paddingTop: 16,
            paddingBottom: 36,
            gap: 28,
          }}
        >
          {content_fromProps_component}
        </ScrollView>
        {footer_fromProps_component && (
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: '#E2E2E2',
              paddingVertical: 12,
              paddingHorizontal: inset_fromHook_component,
              gap: 8,
            }}
          >
            {footer_fromProps_component}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
const reduceMotion_fromSettings_component = createContext(true)
export function MotionPreference({ children: content_fromProps_component }: Content) {
  const [reduced_fromState_component, setReduced_fromState_component] = useState(true)
  useFocusEffect(
    useCallback(() => {
      void AccessibilityInfo.isReduceMotionEnabled().then(setReduced_fromState_component)
      const listener_fromSettings_component = AccessibilityInfo.addEventListener(
        'reduceMotionChanged',
        setReduced_fromState_component,
      )
      return () => {
        listener_fromSettings_component.remove()
      }
    }, []),
  )
  return (
    <reduceMotion_fromSettings_component.Provider value={reduced_fromState_component}>
      {content_fromProps_component}
    </reduceMotion_fromSettings_component.Provider>
  )
}
export function Sheet({
  scrollRef: scrollRef_fromProps_component,
  title: title_fromProps_component,
  close: close_fromProps_component,
  children: content_fromProps_component,
}: Content & { title: string; close: () => void; scrollRef?: Ref<ScrollViewInstance> }) {
  const inset_fromHook_component = useInset()
  return (
    <Modal
      transparent
      onRequestClose={close_fromProps_component}
      animationType={useContext(reduceMotion_fromSettings_component) ? 'none' : 'slide'}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0006' }}
      >
        <SafeAreaView
          edges={['bottom']}
          style={{
            maxHeight: '92%',
            backgroundColor: 'white',
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            paddingHorizontal: inset_fromHook_component,
          }}
        >
          <View style={[layout_fromDesign_component.row, { paddingVertical: 8 }]}>
            <View style={{ flex: 1 }}>
              <Copy kind="heading">{title_fromProps_component}</Copy>
            </View>
            <Button link title="Close" onPress={close_fromProps_component} />
          </View>
          <ScrollView
            ref={scrollRef_fromProps_component}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 16, paddingBottom: 28 }}
          >
            {content_fromProps_component}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  )
}
export function dateLabel(date_fromInput_component: string) {
  return new Date(date_fromInput_component.slice(0, 10) + 'T12:00:00').toLocaleDateString(
    'en-GB',
    { day: 'numeric', month: 'short', year: 'numeric' },
  )
}
export function clock(seconds_fromInput_component: number) {
  return [
    Math.floor(seconds_fromInput_component / 60),
    Math.floor(seconds_fromInput_component % 60),
  ]
    .map((part_fromTime_component) => String(part_fromTime_component).padStart(2, '0'))
    .join(':')
}
