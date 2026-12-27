import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useIsWyLiked } from '@/store/user/hook'
import { useI18n } from '@/lang'
import { hasDislike } from '@/core/dislikeList'
import { existsFile } from '@/utils/fs'
import { isOneDriveMusicInfo } from '@/core/oneDrive/utils'
import commonState from '@/store/common/state'
import { navigations } from '@/navigation'
import musicSdk from '@/utils/musicSdk'
import Popup, { type PopupType } from './common/Popup'
import Text from './common/Text'
import Image from './common/Image'
import { SvgIcon } from './common/SvgIcon'
import SongInfoModal, { type SongInfoModalType } from './SongInfoModal'

interface Actions<T> {
  onPlay?: (info: T) => void
  onPlayLater?: (info: T) => void
  onAdd: (info: T) => void
  onDownload?: (info: T) => void
  onLike?: (info: T) => void
  onBeforeComment?: () => void
  onSongInfo?: (info: T) => void
  onCopyName: (info: T) => void
  onArtistDetail?: (info: T) => void
  onAlbumDetail?: (info: T) => void
  onSimilarSongs?: (info: T) => void
  onPlayMv?: (info: T) => void
  onMusicSourceDetail?: (info: T) => void
  onDislikeMusic: (info: T) => void
  onMove?: (info: T) => void
  onChangePosition?: (info: T) => void
  onToggleSource?: (info: T) => void
  onEditMetadata?: (info: T) => void
  onRemove?: (info: T) => void
}

export default function SongMenuSheet<T extends { musicInfo: LX.Music.MusicInfo }>({
  selection, actions,
}: { selection: T, actions: Actions<T> }) {
  const popup = useRef<PopupType>(null)
  const detail = useRef<SongInfoModalType>(null)
  const t = useI18n()
  const theme = useTheme()
  const song = selection.musicInfo
  const display = song.meta.toggleMusicInfo ?? song
  const liked = useIsWyLiked(song.meta.songId)
  const download = useSettingValue('download.enable')
  const playLater = useSettingValue('menu.playLater')
  const addTo = useSettingValue('menu.addTo')
  const moveTo = useSettingValue('menu.moveTo')
  const changePosition = useSettingValue('menu.changePosition')
  const changeSource = useSettingValue('menu.changeSource')
  const share = useSettingValue('menu.share')
  const mv = useSettingValue('menu.playMV')
  const songDetail = useSettingValue('menu.songDetail')
  const dislike = useSettingValue('menu.dislike')
  const [editablePath, setEditablePath] = useState<string | null>(null)
  const localPath = actions.onEditMetadata && song.source === 'local' ? song.meta.filePath : null

  useEffect(() => {
    popup.current?.setVisible(true)
    if (!localPath) return
    let current = true
    setEditablePath(null)
    void existsFile(localPath).then(exists => {
      if (current && exists) setEditablePath(localPath)
    })
    return () => { current = false }
  }, [selection, localPath])

  const close = () => popup.current?.setVisible(false)
  const action = (icon: string, label: string, run?: (info: T) => void, disabled = false) => {
    if (!run) return null
    const destructive = icon === 'trash'
    return (
      <TouchableOpacity
        accessibilityRole="button"
        disabled={disabled}
        style={[styles.action, disabled && styles.disabled]}
        onPress={() => {
          close()
          run(selection)
        }}
      >
        <View style={[styles.icon, { backgroundColor: theme['c-button-background'] }]}>
          <SvgIcon name={icon} rawSize={21} color={destructive || icon === 'heart-filled' ? theme['c-liked'] : theme['c-primary']} />
        </View>
        <Text style={styles.label} color={destructive ? theme['c-liked'] : theme['c-font']}>{label}</Text>
      </TouchableOpacity>
    )
  }

  return (
    <>
      <Popup ref={popup} closeBtn={false}>
        <View style={[styles.header, { borderBottomColor: theme['c-border-background'] }]}>
          <Image url={display.meta.picUrl} style={styles.cover} />
          <View style={styles.info}>
            <Text size={17} style={styles.title} numberOfLines={1}>{display.name}</Text>
            <Text size={13} color={theme['c-font-label']} numberOfLines={1}>
              {display.singer || t('song_info_unknown_singer')}
            </Text>
          </View>
          <TouchableOpacity style={styles.close} onPress={close} accessibilityRole="button" accessibilityLabel={t('close')}>
            <SvgIcon name="close-x" rawSize={22} color={theme['c-font-label']} />
          </TouchableOpacity>
        </View>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {action('play-solid', t('play'), actions.onPlay)}
          {playLater && action('play-later', t('play_later'), actions.onPlayLater)}
          {addTo && !isOneDriveMusicInfo(song) && action('plus-circle', t(song.source === 'local' ? 'playlist_add_local' : 'add_to'), actions.onAdd)}
          {download && song.source !== 'local' && action('download-tray', t('download'), actions.onDownload)}
          {song.source !== 'local' && Boolean((musicSdk as any)[song.source]?.comment) && action('comment-bubble', t('play_detail_shortcut_comment'), () => {
            actions.onBeforeComment?.()
            const target = commonState.componentIds[commonState.componentIds.length - 1]?.id
            if (target) navigations.pushCommentScreen(target, song)
          })}
          {song.source === 'wy' && (
            <>
              {action(liked ? 'heart-filled' : 'heart-outline', t(liked ? 'song_unlike' : 'song_like'), actions.onLike)}
              {action('artist', t('artist_detail'), actions.onArtistDetail)}
              {action('album-disc', t('album_detail'), actions.onAlbumDetail)}
              {action('wave', t('similar_songs'), actions.onSimilarSongs)}
              {!!song.meta.mv && mv && action('video', t('play_MV'), actions.onPlayMv)}
            </>
          )}
          {(songDetail || actions.onSongInfo) && action('info-circle', t('song_info'), actions.onSongInfo ?? (() => detail.current?.show(song)))}
          {songDetail && song.source !== 'local' && action('external', t('music_source_detail'), actions.onMusicSourceDetail)}
          {share && action('share', t('copy_name'), actions.onCopyName)}
          {song.source === 'local' && action('edit', t('edit_metadata'), actions.onEditMetadata, !localPath || editablePath !== localPath)}
          {moveTo && action('move', t('move_to'), actions.onMove)}
          {changePosition && action('reorder', t('change_position'), actions.onChangePosition)}
          {changeSource && action('refresh-cw', t('toggle_source'), actions.onToggleSource)}
          {dislike && action('ban', t('dislike'), actions.onDislikeMusic, hasDislike(song))}
          {action('trash', t('delete'), actions.onRemove)}
        </ScrollView>
      </Popup>
      {!actions.onSongInfo && <SongInfoModal ref={detail} />}
    </>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, paddingLeft: 20, paddingRight: 8, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  cover: { width: 54, height: 54, borderRadius: 14 },
  info: { flex: 1, gap: 4 },
  title: { fontWeight: '700' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24 },
  action: { minHeight: 54, paddingVertical: 7, flexDirection: 'row', gap: 14, alignItems: 'center' },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  label: { flex: 1, fontWeight: '500' },
  disabled: { opacity: 0.4 },
})
