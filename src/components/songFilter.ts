import { createContext, type RefObject, useContext, useEffect, useMemo, useRef } from 'react'
import type { FlatList } from 'react-native'

export const SongFilterContext = createContext<{ query: string, close: () => void } | null>(null)

export function matchesSong(song: LX.Music.MusicInfo, query: string) {
  const info = song.meta.toggleMusicInfo ?? song
  return info.name.toLowerCase().includes(query)
    || info.singer.toLowerCase().includes(query)
    || info.meta.albumName?.toLowerCase().includes(query)
}

export function useFilteredSongs<T extends LX.Music.MusicInfo>(
  songs: T[], listRef: RefObject<FlatList>, rowNum = 1,
) {
  const filter = useContext(SongFilterContext)
  const query = filter?.query ?? ''
  const result = useMemo(() => {
    if (!query) return { query, visible: songs, indices: null }
    const indices: number[] = []
    const visible = songs.filter((song, index) => {
      if (!matchesSong(song, query)) return false
      indices.push(index)
      return true
    })
    return { query, visible, indices }
  }, [songs, query])
  // 歌曲行会按原索引复用，旧的长按和区间选择回调也要读取当前筛选结果。
  const visibleRef = useRef(result.visible)
  visibleRef.current = result.visible
  const visibleIndex = (item: T, index: number) =>
    visibleRef.current[index] === item ? index : visibleRef.current.indexOf(item)

  const pendingJump = useRef<{ id: string, animated: boolean } | null>(null)
  const scrollToInfo = ({ id }: { id: string }, animated = true) => {
    const index = result.visible.findIndex(song => song.id === id)
    if (index >= 0) {
      listRef.current?.scrollToIndex({ index: Math.floor(index / rowNum), viewPosition: 0.3, animated })
      return true
    }
    if (!filter?.query || !songs.some(song => song.id === id)) return false
    pendingJump.current = { id, animated }
    filter.close()
    return true
  }

  // 等 FlatList 收到完整数据后再按 ID 定位，避免使用筛选前的行号。
  useEffect(() => {
    const jump = pendingJump.current
    if (query || !jump) return
    pendingJump.current = null
    scrollToInfo(jump, jump.animated)
  }, [query])

  return { ...result, visibleRef, visibleIndex, scrollToInfo }
}
