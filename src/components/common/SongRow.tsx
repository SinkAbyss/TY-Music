import { useRef } from 'react'
import { View, TouchableOpacity, StyleSheet } from 'react-native'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { scaleSizeH } from '@/utils/pixelRatio'
import { LIST_ITEM_HEIGHT } from '@/config/constant'
import { type RowInfo } from '@/utils/tools'
import { type Position } from './Menu'
import Text from './Text'
import Badge, { type BadgeType } from './Badge'
import Image from './Image'
import PlayingIcon from './PlayingIcon'
import { SvgIcon } from './SvgIcon'

export const ITEM_HEIGHT = scaleSizeH(LIST_ITEM_HEIGHT)

const useQualityTag = (musicInfo: LX.Music.MusicInfo) => {
  const t = useI18n()
  const info: { type: BadgeType | null; text: string } = { type: null, text: '' }
  // 本地歌曲不读取在线音质字段，保持 Hook 调用顺序一致。
  if (musicInfo.source === 'local') return info
  // 同步和旧版记录可能没有音质信息，不能因此阻断歌单渲染。
  const qualitys = musicInfo.meta._qualitys ?? {}
  if (qualitys.hires) {
    info.type = 'secondary'
    info.text = t('quality_lossless_24bit')
  } else if (qualitys.flac) {
    info.type = 'sq'
    info.text = t('quality_lossless')
  } else if (qualitys['320k']) {
    info.type = 'hq'
    info.text = t('quality_high_quality')
  }
  return info
}

export default function SongRow({
  item, index, width, selected, playing, showCover, showSource, isShowAlbumName,
  isShowInterval, qualityTag, historySource, rank, supported = true, liked,
  onPress, onLongPress, onLike, onShowMenu,
}: {
  item: LX.Music.MusicInfo
  index: number
  width: RowInfo['rowWidth']
  selected: boolean
  playing: boolean
  showCover: boolean
  showSource?: boolean
  isShowAlbumName: boolean
  isShowInterval: boolean
  qualityTag?: { type: BadgeType, text: string }
  historySource?: string
  rank?: { position: number, count: number | null, score: number }
  supported?: boolean
  liked?: boolean
  onPress: () => void
  onLongPress?: () => void
  onLike?: () => void
  onShowMenu?: (position: Position) => void
}) {
  const theme = useTheme()
  const surface = useCardSurface()
  const t = useI18n()
  const more = useRef<TouchableOpacity>(null)
  const onlineTag = useQualityTag(item)
  const tag = qualityTag ?? onlineTag
  const accent = theme['c-primary-font']
  const muted = theme['c-font-label']
  const singer = [item.singer, isShowAlbumName && item.meta.albumName].filter(Boolean).join(' · ')
  const showMenu = () => {
    more.current?.measure((fx, fy, w, h, x, y) => {
      onShowMenu?.({ x: Math.ceil(x), y: Math.ceil(y), w: Math.ceil(w), h: Math.ceil(h) })
    })
  }

  return (
    <View style={[styles.row, { width, height: ITEM_HEIGHT, backgroundColor: surface }]}>
      {selected || playing ? (
        <View pointerEvents="none" style={[styles.tint, {
          backgroundColor: selected ? theme['c-button-background-selected'] : theme['c-primary-background'],
          borderColor: selected ? accent : 'transparent',
        }]} />
      ) : null}
      <TouchableOpacity
        style={[styles.main, !supported && !playing && styles.dim]}
        onPress={onPress}
        onLongPress={onLongPress ?? (onShowMenu ? showMenu : undefined)}
      >
        {rank || !showCover ? (
          <View style={styles.index}>
            {playing && !showCover ? <PlayingIcon color={accent} /> : (
              <Text size={12} numberOfLines={1} color={rank && rank.position <= 3 ? accent : muted}>{rank?.position ?? index + 1}</Text>
            )}
          </View>
        ) : null}
        {showCover ? (
          <View style={styles.cover}>
            <Image url={item.meta.picUrl} style={styles.art} />
            {playing && <View style={styles.wave}><PlayingIcon color="#fff" /></View>}
          </View>
        ) : null}
        <View style={styles.info}>
          <Text size={15} style={playing ? styles.playing : styles.title} color={playing ? accent : theme['c-font']} numberOfLines={1}>
            {item.name}
            {item.alias ? <Text size={13} color={muted}> ({item.alias})</Text> : null}
          </Text>
          <View style={styles.meta}>
            <View style={styles.tags}>
              {showSource ? <Badge type="tertiary">{item.source.toUpperCase()}</Badge> : null}
              {tag.type ? <Badge type={tag.type}>{tag.text}</Badge> : null}
              {item.source !== 'local' && item.meta.fee === 1 ? <Badge type="vip">VIP</Badge> : null}
              {item.source === 'wy' && item.meta.originCoverType === 2 ? <Badge>cover</Badge> : null}
              {historySource ? <Badge>{historySource}</Badge> : null}
            </View>
            <Text style={styles.singer} size={12} color={muted} numberOfLines={1}>{singer}</Text>
          </View>
        </View>
        {rank ? (
          <View style={styles.rank}>
            {rank.count != null && <Text size={11} color={muted} numberOfLines={1}>{t('rank_count', { count: rank.count })}</Text>}
            {rank.score > 0 && <View style={{ height: 3, marginTop: 3, borderRadius: 2, backgroundColor: accent, width: `${rank.score}%` }} />}
          </View>
        ) : isShowInterval ? (
          <Text size={11} color={playing ? accent : muted} numberOfLines={1}>{item.interval}</Text>
        ) : null}
      </TouchableOpacity>
      {onLike && (
        <TouchableOpacity
          onPress={onLike}
          style={styles.like}
          accessibilityRole="button"
          accessibilityLabel={t(liked ? 'song_unlike' : 'song_like')}
        >
          <SvgIcon name={liked ? 'heart-filled' : 'heart-outline'} rawSize={21} color={liked ? theme['c-liked'] : muted} />
        </TouchableOpacity>
      )}
      {onShowMenu ? (
        <TouchableOpacity ref={more} onPress={showMenu} style={styles.more} accessibilityRole="button" accessibilityLabel={t('song_more')}>
          <SvgIcon name="dots-vertical" rawSize={23} color={muted} />
        </TouchableOpacity>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingLeft: 10, borderRadius: 14 },
  tint: { ...StyleSheet.absoluteFillObject, borderRadius: 14, borderWidth: 1 },
  main: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center' },
  dim: { opacity: 0.6 },
  index: { width: 32, alignItems: 'center', marginRight: 6 },
  cover: { marginRight: 11, borderRadius: 12, overflow: 'hidden' },
  art: { width: 46, height: 46, borderRadius: 12 },
  wave: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,20,38,0.52)' },
  info: { flex: 1, marginRight: 6 },
  title: { fontWeight: '500' },
  playing: { fontWeight: '700' },
  meta: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  tags: { flexDirection: 'row', maxWidth: '62%' },
  singer: { flex: 1 },
  rank: { width: 56, alignItems: 'flex-end' },
  like: { width: 38, height: '100%', alignItems: 'center', justifyContent: 'center' },
  more: { width: 44, height: '100%', alignItems: 'center', justifyContent: 'center' },
})
