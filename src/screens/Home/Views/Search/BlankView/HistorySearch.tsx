import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { type InitState } from '@/store/hotSearch/state'
import Button from '@/components/common/Button'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { clearHistoryList, getSearchHistory, removeHistoryWord } from '@/core/search/search'
import { SvgIcon } from '@/components/common/SvgIcon'

export type List = NonNullable<InitState['sourceList'][keyof InitState['sourceList']]>

const ListItem = ({
  keyword,
  onSearch,
  onRemove,
}: {
  keyword: string
  onSearch: (keyword: string) => void
  onRemove: (keyword: string) => void
}) => {
  const theme = useTheme()
  return (
    <Button
      style={{ ...styles.button, backgroundColor: theme['c-button-background'] }}
      onPress={() => {
        onSearch(keyword)
      }}
      onLongPress={() => {
        onRemove(keyword)
      }}
    >
      <Text numberOfLines={1} color={theme['c-font']} size={13}>
        {keyword}
      </Text>
    </Button>
  )
}

interface HistorySearchProps {
  onSearch: (keyword: string) => void
}
export interface HistorySearchType {
  show: () => void
}

export default forwardRef<HistorySearchType, HistorySearchProps>((props, ref) => {
  const [list, setList] = useState<List>([])
  const isUnmountedRef = useRef(false)
  const surface = useCardSurface()
  const t = useI18n()
  const theme = useTheme()

  useEffect(() => {
    isUnmountedRef.current = false
    return () => {
      isUnmountedRef.current = true
    }
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      show() {
        void getSearchHistory().then((list) => {
          if (isUnmountedRef.current) return
          setList(list)
        })
      },
    }),
    []
  )

  const handleClear = () => {
    clearHistoryList()
    setList([])
  }

  const handleRemove = useCallback((keyword: string) => {
    setList((list) => {
      list = [...list]
      const index = list.indexOf(keyword)
      list.splice(index, 1)
      removeHistoryWord(index)
      return list
    })
  }, [])

  return list.length ? (
    <View style={[styles.card, { backgroundColor: surface }]}>
      <View style={styles.titleContent}>
        <Text style={styles.title} size={16}>{t('search_history_search')}</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('setting_other_log_btn_clean')} onPress={handleClear} style={styles.titleBtn}>
          <SvgIcon name="trash" color={theme['c-font-label']} size={19} />
        </TouchableOpacity>
      </View>
      <View style={styles.list}>
        {list.map((keyword) => (
          <ListItem
            keyword={keyword}
            key={keyword}
            onSearch={props.onSearch}
            onRemove={handleRemove}
          />
        ))}
      </View>
    </View>
  ) : null
})

const styles = createStyle({
  card: { borderRadius: 20, padding: 16, gap: 12 },
  titleContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleBtn: { width: 42, height: 42, marginVertical: -9, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '700' },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  button: { maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 24, overflow: 'hidden' },
})
