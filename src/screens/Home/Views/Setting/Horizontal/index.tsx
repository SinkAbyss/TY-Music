import { ScrollView, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import NavList from './NavList'
import Main, { pages, type LayoutProps } from '../Main'

export default function Horizontal({ selected, onSelect }: LayoutProps) {
  const theme = useTheme()
  const last = global.lx.settingActiveId
  const id = selected ?? (pages[last] ? last : 'basic')
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ width: '25%', minWidth: 140, borderRightWidth: 1, borderColor: theme['c-border-background'] }}>
        <NavList compact selected={id} onSelect={onSelect} />
      </View>
      <ScrollView key={id} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 15 }}>
        <Main id={id} />
      </ScrollView>
    </View>
  )
}
