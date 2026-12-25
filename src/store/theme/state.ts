import { createContext } from 'react'
import { buildAccentTheme } from '@/theme/themes'

const state = {
  theme: buildAccentTheme('#66CCFF', false),
}

export const ThemeContext = createContext(state.theme)
export default state
