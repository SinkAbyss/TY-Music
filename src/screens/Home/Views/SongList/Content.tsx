import { HomeToolbar } from '@/screens/Home/HomeToolbar'
import { useHomeBack } from '@/screens/Home/HomeInteractionContext'
import { getSongListSetting, saveSongListSetting } from '@/utils/data'
import { useEffect, useRef, useState, useCallback } from 'react'
import { StyleSheet, View } from 'react-native'

import HeaderBar, { type HeaderBarProps, type HeaderBarType } from './HeaderBar'
import songlistState, { type InitState, type SortInfo, type ListInfoItem } from '@/store/songlist/state'
import List, { type ListType } from './List'
import SonglistDetail from '../../../SonglistDetail'
import playerState from '@/store/player/state'
import { LIST_IDS } from '@/config/constant'
import listState from '@/store/list/state'
import { useWySubscribedPlaylists } from '@/store/user/hook'
import MusicInfoOnline = LX.Music.MusicInfoOnline;

interface SonglistInfo {
  source: InitState['sources'][number]
  sortId: SortInfo['id']
  tagId: string
}

export default ({ selectedList, setSelectedList }: {
  selectedList: ListInfoItem | null
  setSelectedList: (item: ListInfoItem | null) => void
}) => {
  const headerBarRef = useRef<HeaderBarType>(null)
  const listRef = useRef<ListType>(null)
  const [scrollToMusicInfo, setScrollToMusicInfo] = useState<MusicInfoOnline | null>(null)
  const songlistInfo = useRef<SonglistInfo>({ source: 'kw', sortId: '5', tagId: '' })
  const subscribedPlaylists = useWySubscribedPlaylists()

  useEffect(() => {
    void getSongListSetting().then((info) => {
      songlistInfo.current.source = info.source
      songlistInfo.current.sortId = info.sortId
      songlistInfo.current.tagId = info.tagId
      headerBarRef.current?.setSource(info.source, info.sortId, info.tagName, info.tagId)
      listRef.current?.loadList(info.source, info.sortId, info.tagId)
    })
  }, [])

  useEffect(() => {
    const handleJumpPosition = async () => {
      let listId = playerState.playMusicInfo.listId
      if (listId === LIST_IDS.TEMP) listId = listState.tempListMeta.id
      if (!listId || !listId.includes('__')) return

      const playlistId = listId.split('__')[1]
      if (subscribedPlaylists.some(p => String(p.id) === playlistId)) return

      const [source, id] = listId.split('__')
      const targetListInfo: ListInfoItem = {
        id,
        source: source as LX.OnlineSource,
        name: '',
        author: '',
        play_count: '',
      }

      const raw = playerState.playMusicInfo.musicInfo
      const musicInfo = raw && 'progress' in raw ? raw.metadata.musicInfo : raw
      if (musicInfo) setScrollToMusicInfo(musicInfo as MusicInfoOnline)
      setSelectedList(targetListInfo)
    }
    global.app_event.on('jumpListPosition', handleJumpPosition)
    return () => {
      global.app_event.off('jumpListPosition', handleJumpPosition)
    }
  }, [subscribedPlaylists, setSelectedList])

  const handleSortChange: HeaderBarProps['onSortChange'] = (id) => {
    songlistInfo.current.sortId = id
    void saveSongListSetting({ sortId: id })
    listRef.current?.loadList(songlistInfo.current.source, id, songlistInfo.current.tagId)
  }

  const handleTagChange: HeaderBarProps['onTagChange'] = (name, id) => {
    songlistInfo.current.tagId = id
    void saveSongListSetting({ tagName: name, tagId: id })
    listRef.current?.loadList(songlistInfo.current.source, songlistInfo.current.sortId, id)
  }

  const handleSourceChange: HeaderBarProps['onSourceChange'] = (source) => {
    songlistInfo.current.source = source
    songlistInfo.current.tagId = ''
    songlistInfo.current.sortId = songlistState.sortList[source]![0].id
    void saveSongListSetting({
      sortId: songlistInfo.current.sortId,
      source,
      tagId: '',
      tagName: '',
    })
    headerBarRef.current?.setSource(
      source,
      songlistInfo.current.sortId,
      '',
      songlistInfo.current.tagId
    )
    listRef.current?.loadList(source, songlistInfo.current.sortId, songlistInfo.current.tagId)
  }

  const handleBack = useCallback(() => {
    setSelectedList(null)
    setScrollToMusicInfo(null)
  }, [setSelectedList])

  useHomeBack(Boolean(selectedList), handleBack)

  return (
    <View style={styles.container}>
      <View style={[styles.container, selectedList && { opacity: 0 }]} pointerEvents={selectedList ? 'none' : 'auto'}>
        <HomeToolbar visible={!selectedList} bar={
          <HeaderBar
            ref={headerBarRef}
            onSortChange={handleSortChange}
            onTagChange={selectedList ? undefined : handleTagChange}
            onSourceChange={handleSourceChange}
            onOpenDetail={setSelectedList}
          />
        }>
          <List ref={listRef} onOpenDetail={setSelectedList} />
        </HomeToolbar>
      </View>
      {selectedList && (
        <View style={StyleSheet.absoluteFill}>
          <SonglistDetail info={selectedList} onBack={handleBack} initialScrollToInfo={scrollToMusicInfo} />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    flex: 1,
  },
})
