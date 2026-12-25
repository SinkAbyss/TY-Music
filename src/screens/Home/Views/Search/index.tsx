import { useHomeBack } from '@/screens/Home/HomeInteractionContext'
import { useRef, useEffect, useState, useCallback } from 'react'
import { type LayoutChangeEvent, View } from 'react-native'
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
  const hasOpenedDetailRef = useRef(false)

  const [headerKey, setHeaderKey] = useState(Date.now())

  const closeDetail = useCallback(() => setSelectedList(null), [])
  useHomeBack(Boolean(selectedList), closeDetail)

  useEffect(() => {
    if (selectedList) {
      hasOpenedDetailRef.current = true
      return
    }
    if (!hasOpenedDetailRef.current) return
    hasOpenedDetailRef.current = false
    setHeaderKey(Date.now())
  }, [selectedList])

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
  }, [headerKey, neteaseOnly])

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
    setSelectedList(item)
  }, [])

  return (
    <View style={styles.container}>
      { !selectedList && (
        <HeaderBar
          key={headerKey}
          neteaseOnly={neteaseOnly}
          ref={headerBarRef}
          onSourceChange={handleSourceChange}
          onTipSearch={handleTipSearch}
          onSearch={handleSearch}
          onHideTipList={handleHideTipList}
          onShowTipList={handleShowTipList}
        />
      )}
      <View style={styles.content} onLayout={handleLayout}>
        { selectedList
          ? <SonglistDetail
            info={selectedList} onBack={closeDetail} initialScrollToInfo={null}
          />
          : (
            <>
              {!neteaseOnly && <TipList ref={searchTipListRef} onSearch={handleSearch} />}
              <List ref={listRef} onSearch={handleSearch} onOpenDetail={handleOpenDetail} />
            </>
          )
        }
      </View>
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
