import { useHeaderTopInset, useMiniPlayerInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { playList } from '@/core/player/player'
import { useMemo, useRef, useState, useEffect, forwardRef, useImperativeHandle } from 'react'
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type FlatListProps, Keyboard,
} from 'react-native'

import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import OnlineListItem from '@/components/OnlineList/ListItem';
import listState from '@/store/list/state'
import playerState from '@/store/player/state'
import { getListPosition, getListPrevSelectId, saveListPosition } from '@/utils/data'
// import { useMusicList } from '@/store/list/hook'
import { getListMusics, setActiveList } from '@/core/list'
import ListItem, { ITEM_HEIGHT } from './ListItem'
import { createStyle, getRowInfo } from '@/utils/tools'
import { usePlayInfo, usePlayMusicInfo } from '@/store/player/hook'
import type { Position } from './ListMenu'
import type { SelectMode } from './MultipleModeBar'
import { useActiveListId } from '@/store/list/hook'
import { useFilteredSongs } from '@/components/songFilter'
import { useSettingValue } from '@/store/setting/hook'

type FlatListType = FlatListProps<LX.Music.MusicInfo>

export interface ListProps {
  onShowMenu: (musicInfo: LX.Music.MusicInfo, index: number, position: Position) => void
  onMuiltSelectMode: () => void
  onSelectAll: (isAll: boolean) => void
  showCover: boolean
}
export interface ListType {
  setIsMultiSelectMode: (isMultiSelectMode: boolean) => void
  setSelectMode: (mode: SelectMode) => void
  selectAll: (isAll: boolean) => void
  getSelectedList: () => LX.List.ListMusics
  scrollToInfo: (info: LX.Music.MusicInfo) => void
  scrollToTop: () => void
}

const usePlayIndex = () => {
  const activeListId = useActiveListId()
  const playMusicInfo = usePlayMusicInfo()
  const playInfo = usePlayInfo()

  const playIndex = useMemo(() => {
    return playMusicInfo.listId == activeListId ? playInfo.playIndex : -1
  }, [activeListId, playInfo.playIndex, playMusicInfo.listId])

  return playIndex
}

const List = forwardRef<ListType, ListProps>(
  ({ onShowMenu, onMuiltSelectMode, onSelectAll, showCover }, ref) => {
    const t = useI18n()
    const paddingTop = useHeaderTopInset()
    const paddingBottom = useMiniPlayerInset()
    const flatListRef = useRef<FlatList>(null)
    const [currentList, setList] = useState<LX.List.ListMusics>([])
    const listFirstScrollRef = useRef(false)
    const isMultiSelectModeRef = useRef(false)
    const selectModeRef = useRef<SelectMode>('single')
    const prevSelectIndexRef = useRef(-1)
    const [selectedList, setSelectedList] = useState<LX.List.ListMusics>([])
    const selectedListRef = useRef<LX.List.ListMusics>([])
    const currentListIdRef = useRef('')
    const waitJumpListPositionRef = useRef(false)
    const rowInfo = useRef(getRowInfo())
    const { visible, query, indices, visibleRef, visibleIndex, scrollToInfo } =
      useFilteredSongs(currentList, flatListRef, rowInfo.current.rowNum)
    const scrollToInfoRef = useRef(scrollToInfo)
    scrollToInfoRef.current = scrollToInfo
    const isShowAlbumName = useSettingValue('list.isShowAlbumName')
    const isShowInterval = useSettingValue('list.isShowInterval')
    const isShowSource = useSettingValue('list.isShowSource')
    // console.log('render music list')

    useEffect(() => {
      if (!selectedListRef.current.length) return
      prevSelectIndexRef.current = -1
      selectedListRef.current = []
      setSelectedList([])
      onSelectAll(false)
    }, [query])

    useImperativeHandle(ref, () => ({
      setIsMultiSelectMode(isMultiSelectMode) {
        isMultiSelectModeRef.current = isMultiSelectMode
        if (!isMultiSelectMode) {
          prevSelectIndexRef.current = -1
          handleUpdateSelectedList([])
        }
      },
      setSelectMode(mode) {
        selectModeRef.current = mode
      },
      selectAll(isAll) {
        let list: LX.List.ListMusics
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
      scrollToInfo,
      scrollToTop() {
        flatListRef.current?.scrollToOffset({
          offset: 0,
          animated: true,
        })
      },
    }))

    useEffect(() => {
      let isUpdateingList = true
      const updateList = (id: string) => {
        if (currentListIdRef.current == id) return
        isUpdateingList = true
        setList([])
        currentListIdRef.current = id
        void Promise.all([getListMusics(id), getListPosition(id)]).then(([list, position]) => {
          requestAnimationFrame(() => {
            if (currentListIdRef.current != id) return
            selectedListRef.current = []
            setSelectedList([])
            setList([...list])
            requestAnimationFrame(() => {
              isUpdateingList = false
              listFirstScrollRef.current = true
              if (waitJumpListPositionRef.current) {
                waitJumpListPositionRef.current = false
                const { listId, musicInfo } = playerState.playMusicInfo
                if (listId === id && musicInfo && scrollToInfoRef.current(musicInfo, false)) return
              }
              flatListRef.current?.scrollToOffset({ offset: position, animated: false })
            })
          })
        })
      }
      const handleChange = (ids: string[]) => {
        if (!ids.includes(listState.activeListId)) return
        const id = listState.activeListId
        void getListMusics(id).then((list) => {
          if (currentListIdRef.current != id) return
          selectedListRef.current = []
          setSelectedList([])
          setList([...list])
        })
      }

      const handleJumpPosition = () => {
        requestAnimationFrame(() => {
          const { listId, musicInfo } = playerState.playMusicInfo
          if (!listId || !musicInfo) return
          if (listId != listState.activeListId) {
            if (currentListIdRef.current != listId) waitJumpListPositionRef.current = true
            setActiveList(listId)
          } else if (isUpdateingList) {
            waitJumpListPositionRef.current = true
          } else {
            scrollToInfoRef.current(musicInfo)
          }
        })
      }
      if (global.lx.jumpMyListPosition) {
        global.lx.jumpMyListPosition = false
        if (playerState.playMusicInfo.listId) {
          waitJumpListPositionRef.current = true
          updateList(playerState.playMusicInfo.listId)
        } else void getListPrevSelectId().then(updateList)
      } else void getListPrevSelectId().then(updateList)

      global.state_event.on('mylistToggled', updateList)
      global.app_event.on('myListMusicUpdate', handleChange)
      global.app_event.on('jumpListPosition', handleJumpPosition)

      return () => {
        global.state_event.off('mylistToggled', updateList)
        global.app_event.off('myListMusicUpdate', handleChange)
        global.app_event.off('jumpListPosition', handleJumpPosition)
      }
    }, [])

    const activeIndex = usePlayIndex()
    const handlePlay = (index: number) => {
      void playList(listState.activeListId, index)
    }

    const handleUpdateSelectedList = (newList: LX.List.ListMusics) => {
      const count = visibleRef.current.length
      if (newList.length && newList.length === count) onSelectAll(true)
      else if (selectedListRef.current.length === count) onSelectAll(false)
      selectedListRef.current = newList
      setSelectedList(newList)
    }
    const handleSelect = (item: LX.Music.MusicInfo, pressIndex: number) => {
      let newList: LX.List.ListMusics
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

    const handlePress = (item: LX.Music.MusicInfo, index: number) => {
      // console.log(global.lx.homePagerIdle)
      requestAnimationFrame(() => {
        // console.log(global.lx.homePagerIdle)
        if (!global.lx.homePagerIdle) return
        if (isMultiSelectModeRef.current) {
          handleSelect(item, visibleIndex(item, index))
        } else {
          handlePlay(index)
        }
      })
    }

    const handleLongPress = (item: LX.Music.MusicInfo, index: number) => {
      if (isMultiSelectModeRef.current) return
      prevSelectIndexRef.current = visibleIndex(item, index)
      handleUpdateSelectedList([item])
      onMuiltSelectMode()
    }

    const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (listFirstScrollRef.current) {
        listFirstScrollRef.current = false
        return
      }
      if (query) return
      void saveListPosition(listState.activeListId, nativeEvent.contentOffset.y)
    }

    const renderItem: FlatListType['renderItem'] = ({ item, index }) => {
      const originalIndex = indices?.[index] ?? index
      if (item.source === 'wy') {
        // 如果是在线音乐wy，使用 OnlineList 的 ListItem
        return (
          <OnlineListItem
            item={item as LX.Music.MusicInfoOnline} // 类型断言为在线音乐
            index={originalIndex}
            onPress={handlePress}
            onLongPress={handleLongPress}
            onShowMenu={onShowMenu}
            selectedList={selectedList as LX.Music.MusicInfoOnline[]}
            playingId={playerState.playMusicInfo.musicInfo?.id ?? ''} // 传入当前播放ID
            rowInfo={rowInfo.current}
            isShowAlbumName={isShowAlbumName}
            isShowInterval={isShowInterval}
            listId='dailyrec_wy' // 传入当前列表ID以显示爱心图标
            showSource={isShowSource}
            showCover={showCover}
          />
        );
      } else {
        return (
          <ListItem
            item={item}
            index={originalIndex}
            activeIndex={activeIndex}
            onScrollBeginDrag={Keyboard.dismiss}
            onPress={handlePress}
            onLongPress={handleLongPress}
            onShowMenu={onShowMenu}
            selectedList={selectedList}
            rowInfo={rowInfo.current}
            isShowAlbumName={isShowAlbumName}
            isShowInterval={isShowInterval}
            showCover={showCover}
          />
        );
      }
    }
    const getkey: FlatListType['keyExtractor'] = (item) => item.id
    const getItemLayout: FlatListType['getItemLayout'] = (data, index) => {
      return { length: ITEM_HEIGHT, offset: paddingTop + ITEM_HEIGHT * index, index }
    }

    return (
      <FlatList
        contentContainerStyle={{ paddingTop, paddingBottom }}
        ref={flatListRef}
        onScroll={handleScroll}
        style={styles.list}
        data={visible}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={query ? <Text style={{ padding: 20 }}>{t('search_no_matches')}</Text> : null}
        maxToRenderPerBatch={4}
        numColumns={rowInfo.current.rowNum}
        horizontal={false}
        // updateCellsBatchingPeriod={80}
        windowSize={8}
        removeClippedSubviews={true}
        initialNumToRender={12}
        renderItem={renderItem}
        keyExtractor={getkey}
        extraData={activeIndex}
        getItemLayout={getItemLayout}
      />
    )
  }
)

const styles = createStyle({
  container: {
    flex: 1,
  },
  list: {
    flexGrow: 1,
    flexShrink: 1,
  },
})

export default List
