import { ScrollView, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import NavList from './NavList'
import Main, { type LayoutProps } from '../Main'

export default function Horizontal({ selected, onSelect, page, open }: LayoutProps) {
  const theme = useTheme()
  const id = selected ?? 'appearance'
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ width: '25%', minWidth: 140, borderRightWidth: 1, borderColor: theme['c-border-background'] }}>
        <NavList compact selected={id} onSelect={onSelect} />
      </View>
      <ScrollView key={typeof page === 'object' ? page.style : page ?? selected} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 15 }}>
        <Main id={id} page={page} open={open} />
      </ScrollView>
    </View>
  )
}
