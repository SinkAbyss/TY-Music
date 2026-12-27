import { StyleSheet, View } from 'react-native'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'

export default function ThemePreview({ theme }: { theme: LX.ActiveTheme }) {
  const t = useI18n()
  const accent = theme['c-primary-font']
  const buttonInk = theme[theme.isMonochrome ? 'c-on-primary' : 'c-button-font']
  const song = t('setting_theme_preview_song')
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('setting_theme_preview')}
      pointerEvents="none"
      style={[
        styles.preview,
        { backgroundColor: theme['c-main-background'], borderColor: theme['c-border-background'] },
      ]}
    >
      <View style={styles.header}>
        <Text size={13} color={theme['c-font']} style={styles.title} numberOfLines={1}>
          {t('setting_theme_preview')}
        </Text>
        <View style={[styles.button, { backgroundColor: theme[theme.isMonochrome ? 'c-primary' : 'c-button-background'] }]}>
          <SvgIcon name="play-solid" size={11} color={buttonInk} />
          <Text size={12} color={buttonInk}>{t('play_all')}</Text>
        </View>
      </View>
      <View style={[styles.song, { backgroundColor: theme['c-primary-background-active'] }]}>
        <SvgIcon name="rank-bars" size={15} color={accent} />
        <Text size={13} color={accent} numberOfLines={1} style={styles.title}>
          {song}
        </Text>
        <Text size={11} color={accent}>03:42</Text>
      </View>
      <View style={styles.song}>
        <Text size={12} color={theme['c-font-label']}>02</Text>
        <Text size={13} color={theme['c-font']} numberOfLines={1} style={styles.title}>
          {t('setting_theme_preview_next')}
        </Text>
        <Text size={11} color={theme['c-font-label']}>04:16</Text>
      </View>
      <View style={[styles.player, { backgroundColor: theme['c-content-background'] }]}>
        <View style={[styles.cover, { backgroundColor: theme['c-primary-background'] }]}>
          <SvgIcon name="album-disc" size={18} color={accent} />
        </View>
        <View style={styles.title}>
          <Text size={12} color={theme['c-font']} numberOfLines={1}>{song}</Text>
          <View style={[styles.track, { backgroundColor: theme['c-border-background'] }]}>
            <View style={[styles.progress, { backgroundColor: theme['c-primary'] }]} />
          </View>
        </View>
        <SvgIcon name="pause-solid" size={15} color={theme['c-font']} />
        <SvgIcon name="queue-list" size={17} color={theme['c-font']} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  preview: { marginTop: 12, borderRadius: 20, borderWidth: 1, padding: 10 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, marginBottom: 7 },
  title: { flex: 1, fontWeight: '500' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  song: {
    minHeight: 32,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 10,
  },
  player: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 6,
    paddingRight: 14,
    borderRadius: 24,
  },
  cover: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  track: { marginTop: 4, height: 3, borderRadius: 2 },
  progress: { width: '42%', height: '100%', borderRadius: 2 },
})
