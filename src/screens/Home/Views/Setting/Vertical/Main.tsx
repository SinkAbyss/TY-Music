import { View } from 'react-native'
import SettingPages, { type LayoutProps } from '../Main'
import NavList from '../Horizontal/NavList'

export default function Vertical({ selected, onSelect, path, open }: LayoutProps) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, display: selected ? 'none' : 'flex' }}>
        <NavList selected={selected} onSelect={onSelect} />
      </View>
      {selected && <SettingPages id={selected} path={path} open={open} />}
    </View>
  )
}
