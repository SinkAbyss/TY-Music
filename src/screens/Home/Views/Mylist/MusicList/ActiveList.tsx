import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { TouchableOpacity } from 'react-native'

import { SvgIcon } from '@/components/common/SvgIcon'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useActiveListId, useListFetching } from '@/store/list/hook'
import listState from '@/store/list/state'
import { createStyle } from '@/utils/tools'
import { getListPrevSelectId } from '@/utils/data'
import { setActiveList } from '@/core/list'
import Text from '@/components/common/Text'
import { LIST_IDS } from '@/config/constant'
import Loading from '@/components/common/Loading'
import { useSettingValue } from '@/store/setting/hook'

export interface ActiveListProps {
  onShowSearchBar: () => void
  onScrollToTop: () => void
  showCover: boolean
  onToggleView: () => void
}
export interface ActiveListType {
  setVisibleBar: (visible: boolean) => void
}

export default forwardRef<ActiveListType, ActiveListProps>(
  ({ onShowSearchBar, onScrollToTop, showCover, onToggleView }, ref) => {
    const theme = useTheme()
    const surface = useCardSurface()
    const currentListId = useActiveListId()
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
          return listState.allList.find((l) => l.id === currentListId)?.name ?? ''
      }
    }, [currentListId, langId])
    const [visibleBar, setVisibleBar] = useState(true)

    useImperativeHandle(ref, () => ({
      setVisibleBar(visible) {
        setVisibleBar(visible)
      },
    }))

    const showList = () => {
      global.app_event.changeLoveListVisible(true)
    }

    useEffect(() => {
      void getListPrevSelectId().then((id) => {
        setActiveList(id)
      })
    }, [])

    return (
      <TouchableOpacity
        onPress={showList}
        onLongPress={onScrollToTop}
        style={{
          ...styles.currentList,
          opacity: visibleBar ? 1 : 0,
          backgroundColor: surface,
        }}
      >
        <SvgIcon name="queue-list" size={22} color={theme['c-primary-font']} />
        {fetching ? <Loading color={theme['c-button-font']} style={styles.loading} /> : null}
        <Text size={16} style={styles.currentListText} numberOfLines={1}>
          {currentListName}
        </Text>
        <SvgIcon name="chevron-down" size={16} color={theme['c-font-label']} />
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
