import { HomeTopInsetContext } from '@/screens/Home/Vertical/homeOverlayBridge'
import { useHomeToolbar } from '@/screens/Home/HomeToolbar'
import { useHomeBack } from '@/screens/Home/HomeInteractionContext'
import { useRef, useEffect, useState, useCallback } from 'react'
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native'
import HeaderBar, { type HeaderBarProps, type HeaderBarType } from './HeaderBar'
import commonState from '@/store/common/state'
import searchState, { type SearchType } from '@/store/search/state'
import searchMusicState from '@/store/search/music/state'
import searchSonglistState, { type ListInfoItem } from '@/store/search/songlist/state'
import { getSearchSetting, saveSearchSetting } from '@/utils/data'
import {createStyle, toast} from '@/utils/tools'
import TipList, { type TipListType } from './TipList'
import List, { type ListType } from './List'
import { addHistoryWord, setSearchText as setSearchState } from '@/core/search/search'
import SonglistDetail from '../../../SonglistDetail'

interface SearchInfo {
  source: LX.OnlineSource | 'all'
  searchType: 'music' | 'songlist' | 'singer' | 'album'
}

export default ({ neteaseOnly }: { neteaseOnly: boolean }) => {
  const headerBarRef = useRef<HeaderBarType>(null)
  const searchTipListRef = useRef<TipListType>(null)
  const listRef = useRef<ListType>(null)
  const layoutHeightRef = useRef<number>(0)
  const searchInfo = useRef<SearchInfo>({ source: neteaseOnly ? 'wy' : 'kw', searchType: 'music' })
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const tipSearchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [selectedList, setSelectedList] = useState<ListInfoItem | null>(null)
  const { toolbarProps, toolbarBackdrop, contentInset } = useHomeToolbar()

  const closeDetail = useCallback(() => setSelectedList(null), [])
  useHomeBack(Boolean(selectedList), closeDetail)

  const handleHideTipList = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
    if (tipSearchTimeoutRef.current) {
      clearTimeout(tipSearchTimeoutRef.current)
      tipSearchTimeoutRef.current = null
    }
    searchTipListRef.current?.hide()
  }, [])

  // 旋转屏幕也会卸载布局，仍在搜索页时由新布局按原作用域恢复搜索。
  useEffect(() => () => {
    handleHideTipList()
    if (commonState.navActiveId !== 'nav_search') setSearchState('')
  }, [handleHideTipList])

  const handleSearch: HeaderBarProps['onSearch'] = useCallback((text) => {
    handleHideTipList()
    setSelectedList(null)
    setSearchState(text) // 更新全局状态
    searchTipListRef.current?.search(text, layoutHeightRef.current)
    headerBarRef.current?.setText(text)
    headerBarRef.current?.blur()
    void addHistoryWord(text)
    listRef.current?.loadList(text, searchInfo.current.source, searchInfo.current.searchType)
  }, [handleHideTipList])

  useEffect(() => {
    let active = true
    void getSearchSetting().then((info) => {
      if (!active) return
      searchInfo.current.source = neteaseOnly ? 'wy' : info.source
      searchInfo.current.searchType = info.type
      switch (info.type) {
        case 'music':
        case 'singer':
        case 'album':
          headerBarRef.current?.setSourceList(searchMusicState.sources, info.source)
          break
        case 'songlist':
          headerBarRef.current?.setSourceList(searchSonglistState.sources, info.source)
          break
      }
      headerBarRef.current?.setText(searchState.searchText)
      listRef.current?.loadList(
        searchState.searchText,
        searchInfo.current.source,
        searchInfo.current.searchType,
      )
    })

    const handleTypeChange = (type: SearchType) => {
      setSelectedList(null)
      searchInfo.current.searchType = type
      void saveSearchSetting({ type })
      if ((type === 'singer' || type === 'album') && searchInfo.current.source !== 'wy') {
        toast('歌手与专辑搜索目前仅支持网易云源')
      }
      if (searchState.searchText) {
        listRef.current?.loadList(searchState.searchText, searchInfo.current.source, type)
      }
    }
    global.app_event.on('searchTypeChanged', handleTypeChange)

    return () => {
      active = false
      global.app_event.off('searchTypeChanged', handleTypeChange)
    }
  }, [neteaseOnly])

  const handleLayout = (e: LayoutChangeEvent) => {
    layoutHeightRef.current = e.nativeEvent.layout.height
  }
  const handleSourceChange: HeaderBarProps['onSourceChange'] = (source) => {
    setSelectedList(null)
    searchInfo.current.source = source
    void saveSearchSetting({ source })
    if (searchState.searchText) {
      listRef.current?.loadList(searchState.searchText, source, searchInfo.current.searchType)
    }
  }

  const handleTipSearch: HeaderBarProps['onTipSearch'] = (text) => {
    setSearchState(text)
    if (neteaseOnly) return
    if (tipSearchTimeoutRef.current) clearTimeout(tipSearchTimeoutRef.current)
    tipSearchTimeoutRef.current = setTimeout(() => {
      tipSearchTimeoutRef.current = null
      searchTipListRef.current?.search(text, layoutHeightRef.current)
    }, 500)
  }
  const handleShowTipList: HeaderBarProps['onShowTipList'] = () => {
    if (neteaseOnly) return
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null
      searchTipListRef.current?.show(layoutHeightRef.current)
    }, 500)
  }

  const handleOpenDetail = useCallback((item: ListInfoItem) => {
    headerBarRef.current?.blur()
    handleHideTipList()
    setSelectedList(item)
  }, [handleHideTipList])

  return (
    <View style={styles.container}>
      <View style={[styles.content, selectedList && { opacity: 0 }]} pointerEvents={selectedList ? 'none' : 'auto'}>
        <View {...toolbarProps}>
          {toolbarBackdrop}
          <HeaderBar
            neteaseOnly={neteaseOnly}
            ref={headerBarRef}
            onSourceChange={handleSourceChange}
            onTipSearch={handleTipSearch}
            onSearch={handleSearch}
            onHideTipList={handleHideTipList}
            onShowTipList={handleShowTipList}
          />
        </View>
        <View style={styles.content}>
          <HomeTopInsetContext.Provider value={contentInset}>
            <List ref={listRef} onSearch={handleSearch} onOpenDetail={handleOpenDetail} />
          </HomeTopInsetContext.Provider>
          {!neteaseOnly && (
            <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { top: contentInset }]} onLayout={handleLayout}>
              <TipList ref={searchTipListRef} onSearch={handleSearch} />
            </View>
          )}
        </View>
      </View>
      {selectedList && (
        <View style={StyleSheet.absoluteFill}>
          <SonglistDetail info={selectedList} onBack={closeDetail} initialScrollToInfo={null} />
        </View>
      )}
    </View>
  )
}


const styles = createStyle({
  container: {
    width: '100%',
    flex: 1,
  },
  content: {
    flex: 1,
  },
})
