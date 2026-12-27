import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import OnlineList, { type OnlineListType, type OnlineListProps } from '@/components/OnlineList'
import {
  clearListDetail,
  getListDetail,
  setListDetail,
  setListDetailInfo,
} from '@/core/leaderboard'
import boardState from '@/store/leaderboard/state'
import { handlePlay } from './listAction'

// export type MusicListProps = Pick<OnlineListProps,
// 'onLoadMore'
// | 'onPlayList'
// | 'onRefresh'
// >

export interface MusicListType {
  loadList: (source: LX.OnlineSource, listId: string) => void
}

export default forwardRef<MusicListType, {}>((props, ref) => {
  const theme = useTheme()
  const surface = useCardSurface()
  const [leaders, setLeaders] = useState<LX.Music.MusicInfoOnline[]>([])
  const listRef = useRef<OnlineListType>(null)
  const isUnmountedRef = useRef(false)
  const handleListUpdate = useCallback((newList: LX.Music.MusicInfoOnline[]) => {
    if (isUnmountedRef.current) return;
    boardState.listDetailInfo.list = newList
    setLeaders(newList.slice(0, 3))
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      async loadList(source, id) {
        const listDetailInfo = boardState.listDetailInfo
        listRef.current?.setList([])
        if (
          listDetailInfo.id == id &&
          listDetailInfo.source == source &&
          listDetailInfo.list.length
        ) {
          requestAnimationFrame(() => {
            listRef.current?.setList(listDetailInfo.list)
          })
        } else {
          listRef.current?.setStatus('loading')
          const page = 1
          setListDetailInfo(id)
          return getListDetail(id, page)
            .then((listDetail) => {
              const result = setListDetail(listDetail, id, page)
              if (isUnmountedRef.current) return
              requestAnimationFrame(() => {
                listRef.current?.setList(result.list)
                listRef.current?.setStatus(
                  boardState.listDetailInfo.maxPage <= page ? 'end' : 'idle'
                )
              })
            })
            .catch(() => {
              if (boardState.listDetailInfo.list.length && page == 1) clearListDetail()
              listRef.current?.setStatus('error')
            })
        }
      },
    }),
    []
  )

  useEffect(() => {
    isUnmountedRef.current = false
    return () => {
      isUnmountedRef.current = true
    }
  }, [])

  const handlePlayList: OnlineListProps['onPlayList'] = (index) => {
    const listDetailInfo = boardState.listDetailInfo
    // console.log(boardState.listDetailInfo)
    void handlePlay(listDetailInfo.id, listDetailInfo.list, index)
  }
  const handleRefresh: OnlineListProps['onRefresh'] = () => {
    const page = 1
    listRef.current?.setStatus('refreshing')
    getListDetail(boardState.listDetailInfo.id, page, true)
      .then((listDetail) => {
        const result = setListDetail(listDetail, boardState.listDetailInfo.id, page)
        if (isUnmountedRef.current) return
        listRef.current?.setList(result.list)
        listRef.current?.setStatus(boardState.listDetailInfo.maxPage <= page ? 'end' : 'idle')
      })
      .catch(() => {
        if (boardState.listDetailInfo.list.length && page == 1) clearListDetail()
        listRef.current?.setStatus('error')
      })
  }
  const handleLoadMore: OnlineListProps['onLoadMore'] = () => {
    listRef.current?.setStatus('loading')
    const page = boardState.listDetailInfo.list.length ? boardState.listDetailInfo.page + 1 : 1
    getListDetail(boardState.listDetailInfo.id, page)
      .then((listDetail) => {
        const result = setListDetail(listDetail, boardState.listDetailInfo.id, page)
        if (isUnmountedRef.current) return
        listRef.current?.setList(result.list, true)
        listRef.current?.setStatus(boardState.listDetailInfo.maxPage <= page ? 'end' : 'idle')
      })
      .catch(() => {
        if (boardState.listDetailInfo.list.length && page == 1) clearListDetail()
        listRef.current?.setStatus('error')
      })
  }

  return (
    <OnlineList
      ref={listRef}
      onPlayList={handlePlayList}
      ListHeaderComponent={leaders.length ? (
        <View style={styles.podium}>
          {leaders.map((song, index) => (
            <TouchableOpacity
              key={song.id}
              style={[styles.tile, { backgroundColor: surface }]}
              onPress={() => handlePlayList(index)}
            >
              <View style={styles.art}>
                <Image url={song.meta.picUrl} style={styles.image} />
                <View style={[styles.medal, { backgroundColor: theme.isMonochrome ? theme['c-primary'] : ['#B15512', '#56657B', '#985640'][index] }]}>
                  <Text color={theme.isMonochrome ? theme['c-on-primary'] : '#FFF'} size={13} style={styles.bold}>0{index + 1}</Text>
                </View>
              </View>
              <Text size={13} numberOfLines={1} style={styles.bold}>{song.name}</Text>
              <Text size={11} numberOfLines={1} color={theme['c-font-label']}>{song.singer}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : undefined}
      onRefresh={handleRefresh}
      onLoadMore={handleLoadMore}
      onListUpdate={handleListUpdate}
      checkHomePagerIdle
      rowType="medium"
    />
  )
})

const styles = StyleSheet.create({
  podium: { flexDirection: 'row', marginHorizontal: 14, gap: 9, marginVertical: 6 },
  tile: { flex: 1, maxWidth: '33%', padding: 9, gap: 3, borderRadius: 17 },
  art: { marginBottom: 3 },
  image: { width: '100%', aspectRatio: 1.25, maxHeight: 100, borderRadius: 12 },
  medal: {
    position: 'absolute', left: 0, top: 0, borderTopLeftRadius: 12, borderBottomRightRadius: 12,
    paddingVertical: 4, paddingHorizontal: 8,
  },
  bold: { fontWeight: '700' },
})
