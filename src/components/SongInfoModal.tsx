import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import Popup, { type PopupType } from '@/components/common/Popup'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { isOneDriveMusicInfo } from '@/core/oneDrive/utils'
import { formatFirstListenMoment, getSongListeningStats } from '@/core/player/listeningLog'
import { createStyle } from '@/utils/tools'

export interface SongInfoModalType {
  show: (musicInfo: LX.Music.MusicInfo) => void
}

const SOURCE_LABELS: Record<string, string> = {
  wy: '网易云音乐',
  kw: '酷我音乐',
  kg: '酷狗音乐',
  tx: 'QQ 音乐',
  mg: '咪咕音乐',
  local: '本地音乐',
}

const emptyStats = (songId = ''): LX.Player.SongListeningStats => ({
  songId,
  playCount: 0,
  totalSeconds: 0,
  firstPlayedAt: null,
  lastPlayedAt: null,
})

export default forwardRef<SongInfoModalType, {}>((_props, ref) => {
  const theme = useTheme()
  const t = useI18n()
  const popupRef = useRef<PopupType>(null)
  const requestIdRef = useRef(0)
  const isOpenRef = useRef(false)
  const musicInfoRef = useRef<LX.Music.MusicInfo | null>(null)
  const [mounted, setMounted] = useState(false)
  const [musicInfo, setMusicInfo] = useState<LX.Music.MusicInfo | null>(null)
  const [stats, setStats] = useState<LX.Player.SongListeningStats>(() => emptyStats())
  const [loading, setLoading] = useState(false)

  const loadStats = useCallback((songId: string) => {
    const reqId = ++requestIdRef.current
    setLoading(true)
    void getSongListeningStats(songId)
      .then((result) => {
        if (reqId !== requestIdRef.current) return
        setStats(result)
        setLoading(false)
      })
      .catch(() => {
        if (reqId !== requestIdRef.current) return
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    const handleUpdated = () => {
      if (isOpenRef.current && musicInfoRef.current?.id) {
        loadStats(musicInfoRef.current.id)
      }
    }
    global.app_event.on('listeningLogUpdated', handleUpdated)
    return () => {
      global.app_event.off('listeningLogUpdated', handleUpdated)
    }
  }, [loadStats])

  const handleHide = useCallback(() => {
    isOpenRef.current = false
  }, [])

  useImperativeHandle(ref, () => ({
    show(info) {
      isOpenRef.current = true
      musicInfoRef.current = info
      setMusicInfo(info)
      setStats(emptyStats(info.id))
      if (!isOneDriveMusicInfo(info)) {
        loadStats(info.id)
      } else {
        setLoading(false)
      }
      if (mounted) {
        popupRef.current?.setVisible(true)
      } else {
        setMounted(true)
        requestAnimationFrame(() => {
          popupRef.current?.setVisible(true)
        })
      }
    },
  }))

  if (!mounted) return null

  const isOneDrive = isOneDriveMusicInfo(musicInfo)
  const firstMoment =
    stats.firstPlayedAt != null ? formatFirstListenMoment(stats.firstPlayedAt) : null
  const sourceLabel = musicInfo ? SOURCE_LABELS[musicInfo.source] ?? musicInfo.source : ''
  const albumName = musicInfo?.meta?.albumName || ''
  const filePath =
    musicInfo && musicInfo.source === 'local' ? musicInfo.meta.filePath : ''

  const formatDurationText = (seconds: number) => {
    if (seconds <= 0) return t('song_info_no_duration')
    if (seconds < 60) return t('song_info_duration_sec', { count: seconds })
    const minutes = Math.round(seconds / 60)
    if (minutes < 60) return t('song_info_duration_min', { count: minutes })
    return t('song_info_duration_hour', { count: (seconds / 3600).toFixed(1) })
  }

  return (
    <Popup
      ref={popupRef}
      title={musicInfo ? `${t('song_info')} · ${musicInfo.name}` : t('song_info')}
      position="bottom"
      onHide={handleHide}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View
          style={[
            styles.memoryCard,
            {
              backgroundColor: theme['c-primary-light-400-alpha-700'],
              borderColor: theme['c-border-background'],
            },
          ]}
        >
          <Image url={musicInfo?.meta?.picUrl} style={styles.cover} />
          <View style={styles.memoryCol}>
            <Text size={11} color={theme['c-font-label']}>
              {t('song_info_first_listen')}
            </Text>
            <Text size={16} style={styles.memoryHighlight} numberOfLines={1}>
              {loading
                ? t('song_info_loading')
                : firstMoment
                  ? firstMoment.period
                  : t('song_info_first_meet')}
            </Text>
            <Text size={11} color={theme['c-font-label']} numberOfLines={1}>
              {loading
                ? ' '
                : isOneDrive
                  ? t('song_info_untracked_tip')
                  : firstMoment
                    ? firstMoment.timeText
                    : t('song_info_record_tip')}
            </Text>
          </View>
          <View style={[styles.divider, { backgroundColor: theme['c-border-background'] }]} />
          <View style={styles.memoryCol}>
            <Text size={11} color={theme['c-font-label']}>
              {t('song_info_play_count')}
            </Text>
            <Text size={18} color={theme['c-primary-font']} style={styles.memoryHighlight}>
              {loading ? '...' : t('rank_count', { count: stats.playCount })}
            </Text>
            <Text size={11} color={theme['c-font-label']} numberOfLines={1}>
              {loading ? ' ' : formatDurationText(stats.totalSeconds)}
            </Text>
          </View>
        </View>

        {musicInfo ? (
          <View
            style={[
              styles.detailCard,
              {
                backgroundColor: theme['c-button-background'],
                borderColor: theme['c-border-background'],
              },
            ]}
          >
            <Text size={14} style={styles.sectionTitle}>
              {t('song_info_details')}
            </Text>
            <View style={styles.detailRow}>
              <Text size={13} color={theme['c-font-label']} style={styles.detailLabel}>
                {t('song_info_field_name')}
              </Text>
              <Text size={13} style={styles.detailValue} selectable>
                {musicInfo.alias ? `${musicInfo.name} (${musicInfo.alias})` : musicInfo.name}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text size={13} color={theme['c-font-label']} style={styles.detailLabel}>
                {t('song_info_field_singer')}
              </Text>
              <Text size={13} style={styles.detailValue} selectable>
                {musicInfo.singer || t('song_info_unknown_singer')}
              </Text>
            </View>
            {albumName ? (
              <View style={styles.detailRow}>
                <Text size={13} color={theme['c-font-label']} style={styles.detailLabel}>
                  {t('song_info_field_album')}
                </Text>
                <Text size={13} style={styles.detailValue} selectable>
                  {albumName}
                </Text>
              </View>
            ) : null}
            <View style={styles.detailRow}>
              <Text size={13} color={theme['c-font-label']} style={styles.detailLabel}>
                {t('song_info_field_source')}
              </Text>
              <Text size={13} style={styles.detailValue}>
                {sourceLabel}
              </Text>
            </View>
            {musicInfo.interval ? (
              <View style={styles.detailRow}>
                <Text size={13} color={theme['c-font-label']} style={styles.detailLabel}>
                  {t('song_info_field_interval')}
                </Text>
                <Text size={13} style={styles.detailValue}>
                  {musicInfo.interval}
                </Text>
              </View>
            ) : null}
            {filePath ? (
              <View style={styles.detailRow}>
                <Text size={13} color={theme['c-font-label']} style={styles.detailLabel}>
                  {t('song_info_field_path')}
                </Text>
                <Text size={12} color={theme['c-font-label']} style={styles.detailValue} selectable>
                  {filePath}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </Popup>
  )
})

const styles = createStyle({
  scroll: {
    maxHeight: 420,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 24,
    gap: 12,
  },
  memoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  cover: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  memoryCol: {
    flex: 1,
    gap: 3,
  },
  memoryHighlight: {
    fontWeight: '700',
  },
  divider: {
    width: 1,
    height: 36,
  },
  detailCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  sectionTitle: {
    fontWeight: '600',
    marginBottom: 2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  detailLabel: {
    width: 52,
  },
  detailValue: {
    flex: 1,
  },
})
