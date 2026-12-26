import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { View } from 'react-native'
import { type Source, type InitState } from '@/store/hotSearch/state'
import Button from '@/components/common/Button'
import { getList } from '@/core/hotSearch'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'

interface ListProps {
  onSearch: (keyword: string) => void
}
export interface HotSearchType {
  show: (source: Source) => void
}

export type List = NonNullable<InitState['sourceList'][keyof InitState['sourceList']]>

const ListItem = ({
  keyword,
  onSearch,
}: {
  keyword: string
  onSearch: (keyword: string) => void
}) => {
  const theme = useTheme()
  return (
    <Button
      style={{ ...styles.button, backgroundColor: theme['c-primary-background'] }}
      onPress={() => {
        onSearch(keyword)
      }}
    >
      <Text numberOfLines={1} color={theme['c-primary-font']} size={13}>
        {keyword}
      </Text>
    </Button>
  )
}

export default forwardRef<HotSearchType, ListProps>((props, ref) => {
  const [list, setList] = useState<List>([])
  const surface = useCardSurface()
  const t = useI18n()

  const sourceRef = useRef<Source>()
  const isUnmountedRef = useRef(false)
  useEffect(() => {
    isUnmountedRef.current = false
    return () => {
      isUnmountedRef.current = true
    }
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      show(source) {
        if (sourceRef.current !== source) setList([])
        sourceRef.current = source
        void getList(source).then((list) => {
          if (isUnmountedRef.current || source !== sourceRef.current) return
          setList(list)
        })
      },
    }),
    []
  )

  return list.length ? (
    <View style={[styles.card, { backgroundColor: surface }]}>
      <Text style={styles.title} size={16}>
        {t('search_hot_search')}
      </Text>
      <View style={styles.list}>
        {list.map((keyword) => (
          <ListItem keyword={keyword} key={keyword} onSearch={props.onSearch} />
        ))}
      </View>
    </View>
  ) : null
})

const styles = createStyle({
  card: { borderRadius: 20, padding: 16, gap: 12 },
  title: { fontWeight: '700' },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  button: { maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 24, overflow: 'hidden' },
})
