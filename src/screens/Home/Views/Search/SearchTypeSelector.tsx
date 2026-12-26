import { useEffect, useMemo, useState } from 'react'
import { ScrollView, TouchableOpacity, View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { type SearchType } from '@/store/search/state'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { getSearchSetting } from '@/utils/data'

const SEARCH_TYPE_LIST = ['music', 'songlist', 'singer', 'album'] as const

export default () => {
  const t = useI18n()
  const theme = useTheme()
  const [type, setType] = useState<SearchType>('music')

  useEffect(() => {
    void getSearchSetting().then((info) => {
      setType(info.type)
    })
  }, [])

  const list = useMemo(() => {
    return SEARCH_TYPE_LIST.map((type) => ({ label: t(`search_type_${type}`), id: type }))
  }, [t])

  const handleTypeChange = (type: SearchType) => {
    setType(type)
    global.app_event.searchTypeChanged(type)
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.tabs}
      keyboardShouldPersistTaps="always"
      showsHorizontalScrollIndicator={false}
      horizontal
    >
      {list.map(({ id, label }) => {
        const active = type === id
        return (
          <TouchableOpacity
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={styles.button}
            onPress={() => handleTypeChange(id)}
          >
            <Text
              size={14}
              numberOfLines={1}
              style={{ fontWeight: active ? '700' : '500' }}
              color={active ? theme['c-primary-font'] : theme['c-font-label']}
            >
              {label}
            </Text>
            <View style={[styles.indicator, { backgroundColor: active ? theme['c-primary-font'] : 'transparent' }]} />
          </TouchableOpacity>
        )
      })}
    </ScrollView>
  )
}

const styles = createStyle({
  container: { height: '100%', flexShrink: 1 },
  tabs: { flexGrow: 1 },
  button: { flexGrow: 1, minWidth: 46, paddingHorizontal: 5, justifyContent: 'center', alignItems: 'center' },
  indicator: { width: 20, height: 3, borderRadius: 2, marginTop: 4 },
})
