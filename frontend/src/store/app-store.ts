import { createStore } from 'zustand/vanilla'

import { createThemeSlice } from '@/features/theme/theme-slice'
import { createVisitSlice } from '@/features/visit/visit-slice'
export function createAppStore() {
  return createStore(() => ({ ...createThemeSlice(), ...createVisitSlice() }))
}
export const appState_fromZustand_store = createAppStore()
export { appState_fromZustand_store as appStore }
