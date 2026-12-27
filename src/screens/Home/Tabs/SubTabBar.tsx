import { memo, useState } from 'react'
import { Animated, TouchableOpacity, View } from 'react-native'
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
  progress,
}: {
  items: ReadonlyArray<SubTabItem<T>>
  activeId: T
  progress: Animated.Value
  onChange: (id: T) => void
}) {
  const theme = useTheme()

  const surface = useCardSurface()
  const [width, setWidth] = useState(0)
  const tabWidth = width / items.length
  return (
    <View style={[styles.wrap, { backgroundColor: surface }]}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}>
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
          </TouchableOpacity>
        )
      })}
      {width > 0 && (
        <Animated.View pointerEvents="none" style={[styles.indicator, {
          left: (tabWidth - styles.indicator.width) / 2,
          backgroundColor: theme['c-primary'],
          transform: [{ translateX: Animated.multiply(progress, tabWidth) }],
        }]} />
      )}
    </View>
  )
}) as <T extends string>(props: {
  items: ReadonlyArray<SubTabItem<T>>
  activeId: T
  progress: Animated.Value
  onChange: (id: T) => void
}) => JSX.Element

const styles = createStyle({
  wrap: { flexDirection: 'row', marginHorizontal: 14, marginVertical: 5, borderRadius: 18 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, minHeight: 46 },
  activeText: { fontWeight: '700' },
  indicator: { position: 'absolute', bottom: 4, width: 22, height: 3, borderRadius: 2 },
})
