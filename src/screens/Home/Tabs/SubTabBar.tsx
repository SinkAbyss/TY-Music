import { memo } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'

export interface SubTabItem<T extends string = string> {
  id: T
  label: string
}

export default memo(function SubTabBar<T extends string>({
  items,
  activeId,
  onChange,
}: {
  items: ReadonlyArray<SubTabItem<T>>
  activeId: T
  onChange: (id: T) => void
}) {
  const theme = useTheme()

  const surface = useCardSurface()
  return (
    <View style={[styles.wrap, { backgroundColor: surface }]}>
      {items.map(item => {
        const active = item.id === activeId
        return (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.75}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(item.id)}
            style={styles.tab}
          >
            <Text
              size={15}
              numberOfLines={1}
              adjustsFontSizeToFit
              color={active ? theme['c-primary-font'] : theme['c-font-label']}
              style={active && styles.activeText}
            >
              {item.label}
            </Text>
            <View style={[styles.indicator, active && { backgroundColor: theme['c-primary-font'] }]} />
          </TouchableOpacity>
        )
      })}
    </View>
  )
}) as <T extends string>(props: {
  items: ReadonlyArray<SubTabItem<T>>
  activeId: T
  onChange: (id: T) => void
}) => JSX.Element

const styles = createStyle({
  wrap: { flexDirection: 'row', marginHorizontal: 14, marginVertical: 5, borderRadius: 18 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, minHeight: 46 },
  activeText: { fontWeight: '700' },
  indicator: { position: 'absolute', bottom: 4, width: 22, height: 3, borderRadius: 2 },
})
