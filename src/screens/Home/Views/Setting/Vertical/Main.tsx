import { ScrollView, View } from 'react-native'
import Main, { type LayoutProps } from '../Main'
import NavList from '../Horizontal/NavList'

export default function Vertical({ selected, onSelect, page, open }: LayoutProps) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, display: selected ? 'none' : 'flex' }}>
        <NavList selected={selected} onSelect={onSelect} />
      </View>
      {selected && (
        <View style={{ flex: 1 }}>
          <ScrollView key={typeof page === 'object' ? page.style : page ?? selected} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 15, paddingBottom: 96 }}>
            <Main id={selected} page={page} open={open} />
          </ScrollView>
        </View>
      )}
    </View>
  )
}
