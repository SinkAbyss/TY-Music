import { forwardRef, useImperativeHandle, useMemo, useState } from 'react'
import { TouchableOpacity } from 'react-native'

import { SvgIcon } from '@/components/common/SvgIcon'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useListFetching, useMyList } from '@/store/list/hook'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'
import { LIST_IDS } from '@/config/constant'
import Loading from '@/components/common/Loading'
import { useSettingValue } from '@/store/setting/hook'

export interface ActiveListProps {
  listId: string
  onBack: () => void
  onShowSearchBar: () => void
  onScrollToTop: () => void
  showCover: boolean
  onToggleView: () => void
}
export interface ActiveListType {
  setVisibleBar: (visible: boolean) => void
}

export default forwardRef<ActiveListType, ActiveListProps>(
  ({ listId: currentListId, onBack, onShowSearchBar, onScrollToTop, showCover, onToggleView }, ref) => {
    const theme = useTheme()
    const surface = useCardSurface()
    const lists = useMyList()
    const fetching = useListFetching(currentListId)
    const langId = useSettingValue('common.langId')
    const currentListName = useMemo(() => {
      switch (currentListId) {
        case LIST_IDS.TEMP:
          return global.i18n.t('list_name_temp')
        case LIST_IDS.DEFAULT:
          return global.i18n.t('list_name_default')
        case LIST_IDS.LOVE:
          return global.i18n.t('list_name_love')
        default:
          return lists.find((l) => l.id === currentListId)?.name ?? ''
      }
    }, [currentListId, langId, lists])
    const [visibleBar, setVisibleBar] = useState(true)

    useImperativeHandle(ref, () => ({
      setVisibleBar(visible) {
        setVisibleBar(visible)
      },
    }))

    return (
      <TouchableOpacity
        onPress={onBack}
        onLongPress={onScrollToTop}
        style={{
          ...styles.currentList,
          opacity: visibleBar ? 1 : 0,
          backgroundColor: surface,
        }}
      >
        <SvgIcon name="back-arrow" size={22} color={theme['c-primary']} />
        {fetching ? <Loading color={theme['c-button-font']} style={styles.loading} /> : null}
        <Text size={16} style={styles.currentListText} numberOfLines={1}>
          {currentListName}
        </Text>
        <TouchableOpacity style={styles.currentListBtns} onPress={onToggleView}>
          <SvgIcon color={theme['c-button-font']} size={19} name={showCover ? 'lyric-lines' : 'album-disc'} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.currentListBtns} onPress={onShowSearchBar}>
          <SvgIcon color={theme['c-button-font']} size={19} name="search-glass" />
        </TouchableOpacity>
      </TouchableOpacity>
    )
  }
)

const styles = createStyle({
  currentList: {
    flexDirection: 'row', marginHorizontal: 14, marginBottom: 6, paddingLeft: 14,
    paddingRight: 4, minHeight: 52, alignItems: 'center', borderRadius: 18,
  },
  currentListText: { flex: 1, marginHorizontal: 10, fontWeight: '700' },
  loading: { marginLeft: 8 },
  currentListBtns: { width: 42, height: 44, justifyContent: 'center', alignItems: 'center' },
})
