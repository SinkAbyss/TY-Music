import { memo, useEffect, useRef, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useHeaderTopInset, useMiniPlayerInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import Loading from '@/components/common/Loading'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useListFetching, useMyList } from '@/store/list/hook'
import { usePlayMusicInfo } from '@/store/player/hook'
import { useI18n } from '@/lang'
import { LIST_IDS } from '@/config/constant'
import { getListMusics } from '@/core/list'
import { type Position } from './ListMenu'

interface Props {
  onOpen: (id: string) => void
  onCreate: () => void
  onShowMenu: (info: { listInfo: LX.List.MyListInfo; index: number }, position: Position) => void
}

const ListItem = memo(({ item, index, playing, onOpen, onShowMenu }: Pick<Props, 'onOpen' | 'onShowMenu'> & {
  item: LX.List.MyListInfo
  index: number
  playing: boolean
}) => {
  const theme = useTheme()
  const surface = useCardSurface()
  const t = useI18n()
  const more = useRef<TouchableOpacity>(null)
  const fetching = useListFetching(item.id)
  const [summary, setSummary] = useState<{ count: number; cover?: string | null }>()
  useEffect(() => {
    let mounted = true
    const refresh = () => {
      void getListMusics(item.id).then(songs => {
        if (mounted) setSummary({ count: songs.length, cover: songs[0]?.meta.picUrl })
      })
    }
    const changed = (ids: string[]) => {
      if (ids.includes(item.id)) refresh()
    }
    refresh()
    global.app_event.on('myListMusicUpdate', changed)
    return () => {
      mounted = false
      global.app_event.off('myListMusicUpdate', changed)
    }
  }, [item.id])

  const showMenu = () => {
    more.current?.measure((_x, _y, w, h, x, y) => onShowMenu({ listInfo: item, index }, { x, y, w, h }))
  }

  return (
    <View style={[styles.row, { backgroundColor: surface }]}>
      <TouchableOpacity style={styles.open} onPress={() => onOpen(item.id)} onLongPress={showMenu}>
        {summary?.cover
          ? <Image url={summary.cover} style={styles.art} />
          : <View style={[styles.art, { backgroundColor: theme['c-primary-background'] }]}>
              <SvgIcon name={item.id === LIST_IDS.LOVE ? 'heart-filled' : 'queue-list'} size={24}
                color={theme[item.id === LIST_IDS.LOVE ? 'c-liked' : 'c-primary']} />
            </View>}
        <View style={styles.info}>
          <Text size={16} numberOfLines={1} style={styles.bold} color={theme[playing ? 'c-primary-font' : 'c-font']}>
            {item.name}
          </Text>
          <Text size={12} color={theme['c-font-label']}>
            {summary ? t('track_total', { count: summary.count }) : t('list_loading')}
          </Text>
        </View>
        {fetching && <Loading color={theme['c-primary']} />}
      </TouchableOpacity>
      <TouchableOpacity ref={more} style={styles.more} onPress={showMenu}
        accessibilityRole="button" accessibilityLabel={t('song_more')}>
        <SvgIcon name="dots-vertical" color={theme['c-font-label']} size={22} />
      </TouchableOpacity>
    </View>
  )
})

let savedDirectoryOffset = 0

export default function Directory({ onOpen, onCreate, onShowMenu }: Props) {
  const paddingTop = useHeaderTopInset()
  const paddingBottom = useMiniPlayerInset()
  const lists = useMyList()
  const playing = usePlayMusicInfo().listId
  const theme = useTheme()
  const t = useI18n()
  const listRef = useRef<FlatList<LX.List.MyListInfo>>(null)
  useEffect(() => {
    if (savedDirectoryOffset > 0) {
      requestAnimationFrame(() => {
        listRef.current?.scrollToOffset({ offset: savedDirectoryOffset, animated: false })
      })
    }
  }, [])
  return (
    <FlatList
      ref={listRef}
      contentContainerStyle={{ paddingTop, paddingBottom }}
      data={lists}
      keyExtractor={item => item.id}
      scrollEventThrottle={32}
      onScroll={e => { savedDirectoryOffset = e.nativeEvent.contentOffset.y }}
      ListHeaderComponent={
        <TouchableOpacity onPress={onCreate} accessibilityRole="button"
          style={[styles.create, { backgroundColor: theme['c-primary-background-active'] }]}>
          <SvgIcon name="plus-circle" size={23} color={theme['c-primary']} />
          <Text size={16} style={styles.bold} color={theme['c-primary-font']}>{t('playlist_new')}</Text>
        </TouchableOpacity>
      }
      renderItem={({ item, index }) => (
        <ListItem item={item} index={index} playing={item.id === playing} onOpen={onOpen} onShowMenu={onShowMenu} />
      )}
    />
  )
}

const styles = StyleSheet.create({
  create: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginHorizontal: 14, marginVertical: 8, minHeight: 54, borderRadius: 18 },
  row: { flexDirection: 'row', marginHorizontal: 14, marginVertical: 4, borderRadius: 18 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 11, gap: 12 },
  art: { width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 4 },
  bold: { fontWeight: '600' },
  more: { width: 48, alignItems: 'center', justifyContent: 'center' },
})
