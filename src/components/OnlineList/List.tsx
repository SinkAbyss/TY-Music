import { useHeaderTopInset, useMiniPlayerInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import {useMemo, useRef, useState, forwardRef, useImperativeHandle, useEffect} from 'react'
import {FlatList, type FlatListProps, Keyboard, RefreshControl, View} from 'react-native'
import ListItem, { ITEM_HEIGHT } from './ListItem'
import { createStyle, getRowInfo, type RowInfoType } from '@/utils/tools'
import type { Position } from './ListMenu'
import type { SelectMode } from './MultipleModeBar'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import settingState from '@/store/setting/state'
import { MULTI_SELECT_BAR_HEIGHT } from './MultipleModeBar'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { handlePlay } from './listAction'
import { useFilteredSongs } from '@/components/songFilter'
import { useSettingValue } from '@/store/setting/hook'

const wait = async (time = 50) => new Promise((resolve) => setTimeout(resolve, time))
type FlatListType = FlatListProps<LX.Music.MusicInfoOnline>
export type { RowInfoType }

export interface ListProps {
  onShowMenu: (musicInfo: LX.Music.MusicInfoOnline, index: number, position: Position) => void
  onMuiltSelectMode: () => void
  onSelectAll: (isAll: boolean) => void
  onRefresh: () => void
  onLoadMore: () => void
  onPlayList?: (index: number) => void
  progressViewOffset?: number
  ListHeaderComponent?: FlatListType['ListEmptyComponent']
  ListFooterComponent?: FlatListType['ListFooterComponent']
  checkHomePagerIdle: boolean
  rowType?: RowInfoType
  forcePlayList?: boolean
  playingId?: string | null
  listId?: string
  onListUpdate?: (list: LX.Music.MusicInfoOnline[]) => void
}

export interface ListType {
  setList: (list: LX.Music.MusicInfoOnline[], isAppend: boolean, showSource: boolean) => void
  setIsMultiSelectMode: (isMultiSelectMode: boolean) => void
  setSelectMode: (mode: SelectMode) => void
  selectAll: (isAll: boolean) => void
  getSelectedList: () => LX.Music.MusicInfoOnline[]
  getList: () => LX.Music.MusicInfoOnline[]
  setStatus: (val: Status) => void
  scrollToInfo: (info: LX.Music.MusicInfoOnline) => void
}

export type Status = 'loading' | 'refreshing' | 'end' | 'error' | 'idle'

const List = forwardRef<ListType, ListProps>(
  (
    {
      onShowMenu,
      onMuiltSelectMode,
      onSelectAll,
      onRefresh,
      listId,
      onLoadMore,
      onPlayList,
      progressViewOffset,
      ListHeaderComponent,
      ListFooterComponent,
      checkHomePagerIdle,
      rowType,
      forcePlayList,
      playingId,
      onListUpdate,
    },
    ref,
  ) => {
    const currentTrack = usePlayerMusicInfo()
    const paddingTop = useHeaderTopInset()
    const [headerHeight, setHeaderHeight] = useState(0)
    const miniPlayerInset = useMiniPlayerInset()
    const theme = useTheme()
    const t = useI18n()
    const flatListRef = useRef<FlatList>(null)
    const [currentList, setList] = useState<LX.Music.MusicInfoOnline[]>([])
    const [showSource, setShowSource] = useState(false)
    const isMultiSelectModeRef = useRef(false)
    const selectModeRef = useRef<SelectMode>('single')
    const prevSelectIndexRef = useRef(-1)
    const [selectedList, setSelectedList] = useState<LX.Music.MusicInfoOnline[]>([])
    const selectedListRef = useRef<LX.Music.MusicInfoOnline[]>([])
    const [visibleMultiSelect, setVisibleMultiSelect] = useState(false)
    const [status, setStatus] = useState<Status>('idle')
    const rowInfo = useRef(getRowInfo(rowType))
    const { visible, query, indices, visibleRef, visibleIndex, scrollToInfo } =
      useFilteredSongs(currentList, flatListRef, rowInfo.current.rowNum)
    const isShowAlbumName = useSettingValue('list.isShowAlbumName')
    const isShowInterval = useSettingValue('list.isShowInterval')

    useEffect(() => {
      if (!selectedListRef.current.length) return
      prevSelectIndexRef.current = -1
      selectedListRef.current = []
      setSelectedList([])
      onSelectAll(false)
    }, [query])

    useImperativeHandle(ref, () => ({
      setList(list, isAppend, showSource) {
        setList(list)
        onListUpdate?.(list)
        setShowSource(showSource)
        if (!isAppend && selectedListRef.current.length)
          setSelectedList((selectedListRef.current = []))
      },
      setIsMultiSelectMode(isMultiSelectMode) {
        isMultiSelectModeRef.current = isMultiSelectMode
        if (!isMultiSelectMode) {
          prevSelectIndexRef.current = -1
          handleUpdateSelectedList([])
        }
        setVisibleMultiSelect(isMultiSelectMode)
      },
      setSelectMode(mode) {
        selectModeRef.current = mode
      },
      selectAll(isAll) {
        let list: LX.Music.MusicInfoOnline[]
        if (isAll) {
          list = [...visible]
        } else {
          list = []
        }
        selectedListRef.current = list
        setSelectedList(list)
      },
      getSelectedList() {
        return selectedListRef.current
      },
      getList() {
        return currentList
      },
      setStatus(val) {
        setStatus(val)
      },
      scrollToInfo,
    }))

    useEffect(() => {
      const handleMusicInfoUpdate = (musicInfo: LX.Music.MusicInfo) => {
        setList(currentList => {
          const index = currentList.findIndex(item => item.id === musicInfo.id)
          if (index > -1) {
            const newList = [...currentList]
            newList[index] = musicInfo as LX.Music.MusicInfoOnline
            onListUpdate?.(newList)
            return newList
          }
          return currentList
        })
      }

      global.app_event.on('musicInfoUpdate', handleMusicInfoUpdate)
      return () => {
        global.app_event.off('musicInfoUpdate', handleMusicInfoUpdate)
      }
    }, [])

    const handleUpdateSelectedList = (newList: LX.Music.MusicInfoOnline[]) => {
      const count = visibleRef.current.length
      if (newList.length && newList.length === count) onSelectAll(true)
      else if (selectedListRef.current.length === count) onSelectAll(false)
      selectedListRef.current = newList
      setSelectedList(newList)
    }

    const handleSelect = (item: LX.Music.MusicInfoOnline, pressIndex: number) => {
      let newList: LX.Music.MusicInfoOnline[]
      if (selectModeRef.current == 'single') {
        prevSelectIndexRef.current = pressIndex
        const index = selectedListRef.current.indexOf(item)
        if (index < 0) {
          newList = [...selectedListRef.current, item]
        } else {
          newList = [...selectedListRef.current]
          newList.splice(index, 1)
        }
      } else {
        if (selectedListRef.current.length) {
          const prevIndex = prevSelectIndexRef.current
          const currentIndex = pressIndex
          if (prevIndex == currentIndex) {
            newList = []
          } else if (currentIndex > prevIndex) {
            newList = visibleRef.current.slice(prevIndex, currentIndex + 1)
          } else {
            newList = visibleRef.current.slice(currentIndex, prevIndex + 1)
            newList.reverse()
          }
        } else {
          newList = [item]
          prevSelectIndexRef.current = pressIndex
        }
      }
      handleUpdateSelectedList(newList)
    }

    const handlePress = (item: LX.Music.MusicInfoOnline, index: number) => {
      requestAnimationFrame(() => {
        if (checkHomePagerIdle && !global.lx.homePagerIdle) return
        if (isMultiSelectModeRef.current) {
          handleSelect(item, visibleIndex(item, index))
        } else {
          if ((forcePlayList || settingState.setting['list.isClickPlayList']) && onPlayList != null) {
            onPlayList(index)
          } else {
            handlePlay(currentList[index])
          }
        }
      })
    }

    const handleLongPress = (item: LX.Music.MusicInfoOnline, index: number) => {
      if (isMultiSelectModeRef.current) return
      prevSelectIndexRef.current = visibleIndex(item, index)
      handleUpdateSelectedList([item])
      onMuiltSelectMode()
    }

    // 筛选后首屏的结果可能不足以触发触底事件，沿用歌单的分页加载。
    useEffect(() => {
      if (query && status === 'idle') onLoadMore()
    }, [query, status, onLoadMore])

    const handleLoadMore = () => {
      if (status != 'idle') return
      onLoadMore()
    }

    const renderItem: FlatListType['renderItem'] = ({ item, index }) => (
      <ListItem
        item={item}
        index={indices?.[index] ?? index}
        listId={listId}
        showSource={showSource}
        onPress={handlePress}
        onLongPress={handleLongPress}
        onShowMenu={onShowMenu}
        selectedList={selectedList}
        playingId={playingId === undefined ? currentTrack.id : playingId}
        rowInfo={rowInfo.current}
        isShowAlbumName={isShowAlbumName}
        isShowInterval={isShowInterval}
      />
    )
    const getkey: FlatListType['keyExtractor'] = (item) => (item as any).playHistoryId ?? item.id
    const getItemLayout: FlatListType['getItemLayout'] = (data, index) => {
      return { length: ITEM_HEIGHT, offset: paddingTop + (ListHeaderComponent ? headerHeight : 0) + ITEM_HEIGHT * index, index }
    }

    const refreshControl = useMemo(
      () => (
        <RefreshControl
          progressViewOffset={paddingTop + (progressViewOffset ?? 0)}
          colors={[theme['c-primary']]}
          refreshing={status == 'refreshing'}
          onRefresh={onRefresh}
        />
      ),
      [status, onRefresh, theme, paddingTop, progressViewOffset],
    )

    const footerComponent = useMemo(() => {
      if (ListFooterComponent) return ListFooterComponent
      let label: FooterLabel
      switch (status) {
        case 'refreshing':
          return null
        case 'loading':
          label = 'list_loading'
          break
        case 'end':
          label = query && !visible.length ? null : 'list_end'
          break
        case 'error':
          label = 'list_error'
          break
        case 'idle':
          label = null
          break
      }
      return <Footer label={label} onLoadMore={onLoadMore} />
    }, [onLoadMore, status, ListFooterComponent, query, visible.length])

    const handleScrollBeginDrag = () => {
      if (listId !== 'search') Keyboard.dismiss()
    }

    return (
      <FlatList
        contentContainerStyle={{
          paddingTop,
          paddingBottom: miniPlayerInset + (visibleMultiSelect ? MULTI_SELECT_BAR_HEIGHT : 0),
        }}
        ref={flatListRef}
        style={styles.list}
        data={visible}
        keyboardShouldPersistTaps="handled"
        numColumns={rowInfo.current.rowNum}
        horizontal={false}
        maxToRenderPerBatch={6}
        // updateCellsBatchingPeriod={80}
        windowSize={10}
        removeClippedSubviews={true}
        initialNumToRender={12}
        renderItem={renderItem}
        keyExtractor={getkey}
        getItemLayout={getItemLayout}
        onScrollBeginDrag={handleScrollBeginDrag}
        // onRefresh={onRefresh}
        // refreshing={refreshing}
        onEndReachedThreshold={0.5}
        onEndReached={query ? undefined : handleLoadMore}
        ListEmptyComponent={query && status === 'end' ? <Text style={{ padding: 20 }}>{t('search_no_matches')}</Text> : null}
        ListHeaderComponent={ListHeaderComponent && (
          <View onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}>
            {typeof ListHeaderComponent === 'function' ? <ListHeaderComponent /> : ListHeaderComponent}
          </View>
        )}
        refreshControl={refreshControl}
        ListFooterComponent={footerComponent}
      />
    )
  },
)

type FooterLabel = 'list_loading' | 'list_end' | 'list_error' | null
const Footer = ({ label, onLoadMore }: { label: FooterLabel, onLoadMore: () => void }) => {
  const theme = useTheme()
  const t = useI18n()
  const handlePress = () => {
    if (label != 'list_error') return
    onLoadMore()
  }
  return label ? (
    <View>
      <Text onPress={handlePress} style={styles.footer} color={theme['c-font-label']}>
        {t(label)}
      </Text>
    </View>
  ) : null
}
const styles = createStyle({
  container: {
    flex: 1,
  },
  list: {
    flexGrow: 1,
    flexShrink: 1,
  },
  footer: {
    textAlign: 'center',
    padding: 10,
  },
})

export default List
