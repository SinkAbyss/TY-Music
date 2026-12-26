import { memo } from 'react'
import { ScrollView, TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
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

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {items.map(item => {
          const active = item.id === activeId
          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onChange(item.id)}
              style={[
                styles.pill,
                {
                  backgroundColor: active
                    ? theme['c-primary-background-active']
                    : theme['c-button-background'],
                },
              ]}
            >
              <Text
                size={13}
                color={active ? theme['c-primary-font'] : theme['c-font-label']}
                style={active ? styles.activeText : undefined}
                numberOfLines={1}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </ScrollView>
    </View>
  )
}) as <T extends string>(props: {
  items: ReadonlyArray<SubTabItem<T>>
  activeId: T
  onChange: (id: T) => void
}) => JSX.Element

const styles = createStyle({
  wrap: {
    flexGrow: 0,
    flexShrink: 0,
    paddingBottom: 2,
  },
  content: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    gap: 8,
    alignItems: 'center',
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  activeText: {
    fontWeight: '600',
  },
})
