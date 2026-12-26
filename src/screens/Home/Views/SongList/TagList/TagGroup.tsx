import { View } from 'react-native'

import Button from '@/components/common/Button'
import { type TagInfoItem } from '@/store/songlist/state'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'

export interface TagGroupProps {
  name: string
  list: TagInfoItem[]
  onTagChange: (name: string, id: string) => void
  activeId: string
}

export default ({ name, list, onTagChange, activeId }: TagGroupProps) => {
  const theme = useTheme()
  const surface = useCardSurface()
  return (
    <View style={[styles.group, { backgroundColor: surface }]}>
      {name ? (
        <Text style={styles.tagTypeTitle} size={16}>
          {name}
        </Text>
      ) : null}
      <View style={styles.tagTypeList}>
        {list.map((item) =>
          activeId == item.id ? (
            <View
              style={{ ...styles.tagButton, backgroundColor: theme['c-primary-background-active'] }}
              key={item.id}
            >
              <Text style={styles.tagButtonText} color={theme['c-primary-font-active']}>
                {item.name}
              </Text>
            </View>
          ) : (
            <Button
              style={{ ...styles.tagButton, backgroundColor: theme['c-button-background'] }}
              key={item.id}
              onPress={() => {
                onTagChange(item.name, item.id)
              }}
            >
              <Text style={styles.tagButtonText} color={theme['c-font']}>
                {item.name}
              </Text>
            </Button>
          )
        )}
      </View>
    </View>
  )
}

const styles = createStyle({
  group: { marginRight: 15, marginBottom: 12, paddingTop: 14, paddingLeft: 14, paddingBottom: 4, borderRadius: 18 },
  tagTypeTitle: {
    fontWeight: '700',
    marginBottom: 10,
  },
  tagTypeList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tagButton: {
    // marginRight: 10,
    borderRadius: 16,
    marginRight: 10,
    marginBottom: 10,
  },
  tagButtonText: {
    fontSize: 13,
    paddingLeft: 12,
    paddingRight: 12,
    paddingTop: 8,
    paddingBottom: 8,
  },
})
