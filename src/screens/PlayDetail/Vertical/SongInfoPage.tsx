import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, TouchableOpacity, View } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { usePlayMusicInfo, usePlayerMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { isOneDriveMusicInfo } from '@/core/oneDrive/utils'
import { formatFirstListenMoment, getSongListeningStats } from '@/core/player/listeningLog'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import DesktopLyricEnable, { type DesktopLyricEnableType } from '@/components/DesktopLyricEnable'
import TimeoutExitEditModal, {
  type TimeoutExitEditModalType,
  useTimeInfo,
} from '@/components/TimeoutExitEditModal'
import { createStyle, toast } from '@/utils/tools'
import { usePlayDetailPalette } from './components/CoverBackdrop'

const SOURCE_I18N_KEYS: Record<string, string> = {
  wy: 'play_detail_source_wy',
  kw: 'play_detail_source_kw',
  kg: 'play_detail_source_kg',
  tx: 'play_detail_source_tx',
  mg: 'play_detail_source_mg',
  local: 'play_detail_source_local',
}

const emptyStats = (songId = ''): LX.Player.SongListeningStats => ({
  songId,
  playCount: 0,
  totalSeconds: 0,
  firstPlayedAt: null,
  lastPlayedAt: null,
})

const getAudioQualitySummary = (musicInfo: LX.Music.MusicInfo, t: ReturnType<typeof useI18n>): string => {
  if (musicInfo.source === 'local') {
    const ext = musicInfo.meta?.ext?.toUpperCase()
    const base = t('play_detail_quality_local')
    return ext ? `${base} · ${ext}` : base
  }
  const q = (musicInfo.meta as LX.Music.MusicInfoMeta_online)?._qualitys ?? {}
  if (q.hires) return 'Hi-Res 24-bit'
  if (q.flac) return t('play_detail_quality_flac')
  if (q['320k']) return 'HQ 320kbps'
  if (q['128k']) return t('play_detail_quality_128k')
  return t('play_detail_quality_stream')
}

export default memo(({ onOpenSetting }: { onOpenSetting: () => void }) => {
  const palette = usePlayDetailPalette()
  const t = useI18n()
  const playMusicInfo = usePlayMusicInfo()
  const playerMusicInfo = usePlayerMusicInfo()
  const circle = useSettingValue('playDetail.style') === 'circle'
  const isCoverSpin = useSettingValue('playDetail.isCoverSpin') && circle
  const desktopLyricEnabled = useSettingValue('desktopLyric.enable')
  const timeInfo = useTimeInfo()
  const desktopLyricRef = useRef<DesktopLyricEnableType>(null)
  const timeoutModalRef = useRef<TimeoutExitEditModalType>(null)
  const reqIdRef = useRef(0)

  const musicInfo = useMemo<LX.Music.MusicInfo | null>(() => {
    const raw = playMusicInfo.musicInfo
    if (!raw) return null
    return 'progress' in raw ? raw.metadata.musicInfo : raw
  }, [playMusicInfo.musicInfo])

  const [stats, setStats] = useState<LX.Player.SongListeningStats>(() => emptyStats(musicInfo?.id))
  const [loadingStats, setLoadingStats] = useState(false)

  const loadStats = useCallback((songId: string) => {
    const reqId = ++reqIdRef.current
    setLoadingStats(true)
    void getSongListeningStats(songId)
      .then((result) => {
        if (reqId !== reqIdRef.current) return
        setStats(result)
        setLoadingStats(false)
      })
      .catch(() => {
        if (reqId !== reqIdRef.current) return
        setLoadingStats(false)
      })
  }, [])

  useEffect(() => {
    if (!musicInfo || isOneDriveMusicInfo(musicInfo)) {
      reqIdRef.current += 1
      setStats(emptyStats(musicInfo?.id))
      setLoadingStats(false)
      return
    }
    setStats(emptyStats(musicInfo.id))
    loadStats(musicInfo.id)
  }, [musicInfo, loadStats])

  useEffect(() => {
    const onUpdated = () => {
      if (musicInfo && !isOneDriveMusicInfo(musicInfo)) {
        loadStats(musicInfo.id)
      }
    }
    global.app_event.on('listeningLogUpdated', onUpdated)
    return () => {
      global.app_event.off('listeningLogUpdated', onUpdated)
    }
  }, [musicInfo, loadStats])

  useEffect(() => {
    return () => {
      reqIdRef.current += 1
    }
  }, [])

  const handleOpenAlbum = useCallback(() => {
    if (!musicInfo || musicInfo.source !== 'wy') return
    const albumId = (musicInfo.meta as any)?.albumId
    if (!albumId) return
    const topComponentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
    if (!topComponentId) return
    navigations.pushAlbumDetailScreen(topComponentId, {
      id: String(albumId),
      name: musicInfo.meta.albumName,
      source: musicInfo.source,
    })
  }, [musicInfo])

  const handleOpenArtist = useCallback((artist: { id: string | number; name: string }) => {
    if (!musicInfo || musicInfo.source !== 'wy' || !artist.id) return
    const topComponentId = commonState.componentIds[commonState.componentIds.length - 1]?.id
    if (!topComponentId) return
    navigations.pushArtistDetailScreen(topComponentId, {
      id: String(artist.id),
      name: artist.name,
    })
  }, [musicInfo])

  const isOneDrive = isOneDriveMusicInfo(musicInfo)
  const firstMoment =
    stats.firstPlayedAt != null ? formatFirstListenMoment(stats.firstPlayedAt) : null
  const albumName = musicInfo?.meta?.albumName || ''
  const canOpenAlbum = Boolean(musicInfo?.source === 'wy' && (musicInfo.meta as any)?.albumId)
  const artists = useMemo(() => {
    if (!musicInfo) return []
    if (musicInfo.artists?.length) return musicInfo.artists
    if (!musicInfo.singer) return []
    return musicInfo.singer
      .split(/[、/,&]/)
      .map(name => name.trim())
      .filter(Boolean)
      .map((name, idx) => ({ id: '', name, key: `${name}_${idx}` }))
  }, [musicInfo])

  const formatDurationText = (seconds: number) => {
    if (seconds <= 0) return t('song_info_no_duration')
    if (seconds < 60) return t('song_info_duration_sec', { count: seconds })
    const minutes = Math.round(seconds / 60)
    if (minutes < 60) return t('song_info_duration_min', { count: minutes })
    return t('song_info_duration_hour', { count: (seconds / 3600).toFixed(1) })
  }

  // 无硬描边的同色系柔和半透明卡片
  const cardStyle = [
    styles.glassCard,
    {
      backgroundColor: palette.surfaceGlass,
    },
  ]

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* 单曲听歌记忆卡 */}
        <View style={cardStyle}>
          <View style={styles.memoryRow}>
            <View style={styles.memoryCol}>
              <View style={styles.metricHeading}>
                <SvgIcon name="play-solid" size={18} color={palette.accent} />
                <Text size={12} color={palette.textSecondary} style={styles.metricLabel}>{t('song_info_play_count')}</Text>
              </View>
              <Text size={21} color={palette.textPrimary} style={styles.boldText} numberOfLines={1} adjustsFontSizeToFit>
                {loadingStats || isOneDrive ? '—' : t('rank_count', { count: stats.playCount })}
              </Text>
            </View>
            <View style={[styles.vDivider, { backgroundColor: palette.borderGlass }]} />
            <View style={styles.memoryCol}>
              <View style={styles.metricHeading}>
                <SvgIcon name="history-clock" size={17} color={palette.accent} />
                <Text size={12} color={palette.textSecondary} style={styles.metricLabel}>{t('song_info_listening_time')}</Text>
              </View>
              <Text size={19} color={palette.textPrimary} style={styles.boldText} numberOfLines={1} adjustsFontSizeToFit>
                {loadingStats || isOneDrive ? '—' : formatDurationText(stats.totalSeconds)}
              </Text>
            </View>
          </View>
          <View style={[styles.firstListen, { borderTopColor: palette.borderGlass }]}>
            <Text size={12} color={palette.textSecondary}>{t('song_info_first_listen')}</Text>
            <Text size={13} color={palette.textPrimary} style={styles.firstValue}>
              {loadingStats
                ? t('song_info_loading')
                : isOneDrive
                  ? t('song_info_untracked_tip')
                  : firstMoment
                    ? [firstMoment.period, firstMoment.timeText].join(' · ')
                    : [t('song_info_first_meet'), t('song_info_record_tip')].join(' · ')}
            </Text>
          </View>
        </View>

        {/* 快捷开关卡片 */}
        <View style={cardStyle}>
          <Text size={15} color={palette.textPrimary} style={styles.sectionTitle}>
            {t('play_detail_quick_controls')}
          </Text>
          <View style={styles.quickGrid}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                if (!circle) return toast(t('play_detail_spin_circle_only'))
                updateSetting({ 'playDetail.isCoverSpin': !isCoverSpin })
              }}
              style={[
                styles.quickTile,
                {
                  backgroundColor: isCoverSpin ? palette.surfaceGlassStrong : 'transparent',
                },
              ]}
            >
              <SvgIcon name="album-disc" size={18} color={isCoverSpin ? palette.accent : palette.textPrimary} />
              <Text size={12} color={isCoverSpin ? palette.accent : palette.textPrimary} style={{ flexShrink: 1 }}>
                {t('play_detail_cover_spin')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => desktopLyricRef.current?.setEnabled(!desktopLyricEnabled)}
              style={[
                styles.quickTile,
                {
                  backgroundColor: desktopLyricEnabled ? palette.surfaceGlassStrong : 'transparent',
                },
              ]}
            >
              <SvgIcon name="lyric-lines" size={18} color={desktopLyricEnabled ? palette.accent : palette.textPrimary} />
              <Text size={12} color={desktopLyricEnabled ? palette.accent : palette.textPrimary} style={{ flexShrink: 1 }}>
                {t('play_detail_desktop_lyric')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => timeoutModalRef.current?.show()}
              style={[
                styles.quickTile,
                {
                  backgroundColor: timeInfo.active ? palette.surfaceGlassStrong : 'transparent',
                },
              ]}
            >
              <SvgIcon name="history-clock" size={18} color={timeInfo.active ? palette.accent : palette.textPrimary} />
              <Text size={12} color={timeInfo.active ? palette.accent : palette.textPrimary} style={{ flexShrink: 1 }}>
                {t('play_detail_sleep_timer')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onOpenSetting}
              style={styles.quickTile}
            >
              <SvgIcon name="sliders" size={18} color={palette.textPrimary} />
              <Text size={12} color={palette.textPrimary} style={{ flexShrink: 1 }}>
                {t('play_detail_playback_setting')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 音频与音源信息卡 */}
        {musicInfo ? (
          <View style={cardStyle}>
            <Text size={15} color={palette.textPrimary} style={styles.sectionTitle}>
              {t('play_detail_audio_info')}
            </Text>
            <View style={styles.infoRow}>
              <Text size={12} color={palette.textMuted} style={styles.infoLabel}>
                {t('song_info_field_source')}
              </Text>
              <Text size={13} color={palette.textPrimary} style={styles.infoValue}>
                {SOURCE_I18N_KEYS[musicInfo.source] ? t(SOURCE_I18N_KEYS[musicInfo.source] as any) : musicInfo.source}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text size={12} color={palette.textMuted} style={styles.infoLabel}>
                {t('play_detail_field_quality')}
              </Text>
              <Text size={13} color={palette.textPrimary} style={styles.infoValue}>
                {getAudioQualitySummary(musicInfo, t)}
              </Text>
            </View>
            {musicInfo.interval ? (
              <View style={styles.infoRow}>
                <Text size={12} color={palette.textMuted} style={styles.infoLabel}>
                  {t('song_info_field_interval')}
                </Text>
                <Text size={13} color={palette.textPrimary} style={styles.infoValue}>
                  {musicInfo.interval}
                </Text>
              </View>
            ) : null}
            {musicInfo.source === 'local' && musicInfo.meta.filePath ? (
              <View style={styles.infoRow}>
                <Text size={12} color={palette.textMuted} style={styles.infoLabel}>
                  {t('song_info_field_path')}
                </Text>
                <Text size={11} color={palette.textSecondary} style={styles.infoValue} selectable>
                  {musicInfo.meta.filePath}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* 出自专辑 */}
        {albumName ? (
          <TouchableOpacity
            activeOpacity={canOpenAlbum ? 0.75 : 1}
            disabled={!canOpenAlbum}
            onPress={handleOpenAlbum}
            style={cardStyle}
          >
            <Text size={15} color={palette.textPrimary} style={styles.sectionTitle}>
              {t('play_detail_from_album')}
            </Text>
            <View style={styles.navRow}>
              <Image url={playerMusicInfo.pic || musicInfo?.meta?.picUrl} style={styles.albumThumb} />
              <View style={styles.navText}>
                <Text size={15} color={palette.textPrimary} style={styles.boldText} numberOfLines={1}>
                  {albumName}
                </Text>
                <Text size={12} color={palette.textSecondary} numberOfLines={1}>
                  {musicInfo?.singer || t('song_info_unknown_singer')}
                </Text>
              </View>
              {canOpenAlbum ? (
                <SvgIcon name="chevron-right" size={18} color={palette.textSecondary} />
              ) : null}
            </View>
          </TouchableOpacity>
        ) : null}

        {/* 参与创作的艺术家 */}
        {artists.length ? (
          <View style={cardStyle}>
            <Text size={15} color={palette.textPrimary} style={styles.sectionTitle}>
              {t('play_detail_artists')}
            </Text>
            {artists.map((artist, idx) => {
              const clickable = Boolean(musicInfo?.source === 'wy' && artist.id)
              return (
                <TouchableOpacity
                  key={`${artist.id || artist.name}_${idx}`}
                  activeOpacity={clickable ? 0.75 : 1}
                  disabled={!clickable}
                  onPress={() => handleOpenArtist(artist)}
                  style={[
                    styles.artistRow,
                    idx > 0 ? { borderTopWidth: 1, borderTopColor: palette.borderGlass } : null,
                  ]}
                >
                  <View style={[styles.artistAvatar, { backgroundColor: palette.surfaceGlassStrong }]}>
                    <SvgIcon name="artist" size={16} color={palette.textPrimary} />
                  </View>
                  <Text size={14} color={palette.textPrimary} style={styles.artistName} numberOfLines={1}>
                    {artist.name}
                  </Text>
                  {clickable ? (
                    <SvgIcon name="chevron-right" size={16} color={palette.textSecondary} />
                  ) : null}
                </TouchableOpacity>
              )
            })}
          </View>
        ) : null}
      </ScrollView>
      <DesktopLyricEnable ref={desktopLyricRef} />
      <TimeoutExitEditModal ref={timeoutModalRef} timeInfo={timeInfo} />
    </>
  )
})

const styles = createStyle({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 32,
    gap: 14,
  },
  glassCard: {
    borderRadius: 22,
    padding: 17,
    gap: 14,
  },
  sectionTitle: {
    fontWeight: '600',
  },
  memoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  metricHeading: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metricLabel: { flexShrink: 1, fontWeight: '600' },
  firstListen: { borderTopWidth: 1, paddingTop: 12, flexDirection: 'row', gap: 12, alignItems: 'center' },
  firstValue: { flex: 1, textAlign: 'right', fontWeight: '500' },
  memoryCol: {
    flex: 1,
    gap: 6,
  },
  vDivider: {
    width: 1,
    height: 38,
  },
  boldText: {
    fontWeight: '700',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickTile: {
    width: '47%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 14,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  infoLabel: {
    width: 48,
  },
  infoValue: {
    flex: 1,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  albumThumb: {
    width: 46,
    height: 46,
    borderRadius: 10,
  },
  navText: {
    flex: 1,
    gap: 2,
  },
  artistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    gap: 12,
  },
  artistAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artistName: {
    flex: 1,
    fontWeight: '500',
  },
})
