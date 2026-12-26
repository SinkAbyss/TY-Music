import { View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import NavList from './NavList'
import SettingPages, { type LayoutProps } from '../Main'

export default function Horizontal({ selected, onSelect, path, open }: LayoutProps) {
  const theme = useTheme()
  const id = selected ?? 'appearance'
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <View style={{ width: '32%', minWidth: 185, maxWidth: 300, borderRightWidth: 1, borderColor: theme['c-border-background'] }}>
        <NavList compact selected={id} onSelect={onSelect} />
      </View>
      <SettingPages wide id={id} path={path} open={open} />
    </View>
  )
}
