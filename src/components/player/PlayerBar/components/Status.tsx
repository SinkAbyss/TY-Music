import { useLrcPlay } from '@/plugins/lyric'
import { useIsPlay, usePlayerMusicInfo, useStatusText } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'

export default ({ autoUpdate }: { autoUpdate: boolean }) => {
  const { text } = useLrcPlay(autoUpdate)
  const statusText = useStatusText()
  const isPlay = useIsPlay()
  const track = usePlayerMusicInfo()
  const theme = useTheme()
  const t = useI18n()
  const status = isPlay ? text : statusText

  return (
    <Text numberOfLines={1} size={11} color={theme['c-font-label']}>
      {track.id ? [track.singer, status].filter(Boolean).join(' · ') : t('mini_player_idle_tip')}
    </Text>
  )
}
