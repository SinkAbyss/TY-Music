import { useHeaderTopInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { StyleSheet, ScrollView, TouchableOpacity, View } from 'react-native'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useSettingValue } from '@/store/setting/hook'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme, useCardSurface } from '@/store/theme/hook'
import { groups, pages, type LayoutProps, type SettingScreenIds } from '../Main'

type Props = Pick<LayoutProps, 'selected' | 'onSelect'> & { compact?: boolean }

export default function NavList({ selected, onSelect, compact }: Props) {
  const topInset = useHeaderTopInset()
  const theme = useTheme()
  const t = useI18n()
  const backgroundColor = useCardSurface()
  const mode = useSettingValue('theme.mode')
  const quality = useSettingValue('player.playQuality')
  const lyrics = useSettingValue('desktopLyric.enable')
  const cookie = useSettingValue('common.wy_cookie')
  const path = useSettingValue('download.path')
  const startup = useSettingValue('common.startupTab')
  const location = useSettingValue('list.addMusicLocationType')
  const status: Partial<Record<SettingScreenIds, string>> = {
    appearance: t(`drawer_theme_${mode}`),
    player: t(quality),
    lyric_desktop: t(lyrics ? 'setting_state_on' : 'setting_state_off'),
    netease: t(cookie ? 'setting_state_saved' : 'setting_state_unset'),
    download: t(path ? 'setting_theme_custom' : 'setting_theme_default'),
    list: t(`setting_list_add_music_location_type_${location}`),
    advanced: startup && startup !== 'last' ? t(`tab_${startup}`) : t('setting_startup_tab_last'),
    version: process.versions.app,
  }
  const accent = theme['c-primary-font']
  const borderColor = theme['c-border-background']
  return (
    <ScrollView contentContainerStyle={compact ? styles.rail : [styles.menu, { paddingTop: topInset + 12 }]}>
      {groups.map(([heading, ids]) => (
        <View key={heading} style={styles.group}>
          <Text size={13} color={accent} style={[styles.heading, { backgroundColor }]} accessibilityRole="header">
            {t(heading)}
          </Text>
          <View style={[styles.card, { borderColor, backgroundColor }]}>
            {ids.map((id, index) => {
              const [, icon, light, dark] = pages[id]
              const color = theme.isDark ? dark : light
              const active = selected === id
              const title = t(`setting_${id}`)
              return (
                <TouchableOpacity
                  key={id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={[title, status[id], t(`setting_h_${id}`)].filter(Boolean).join(', ')}
                  onPress={() => onSelect(id)}
                  style={[styles.row, compact && styles.compact, active && { backgroundColor: theme['c-primary-background-hover'] }]}
                >
                  <View style={[styles.icon, { backgroundColor: color + '1C' }]}>
                    <SvgIcon name={icon} color={color} rawSize={21} />
                  </View>
                  <View style={[styles.body, { borderColor }, index > 0 && styles.divider]}>
                    <View style={styles.label}>
                      <Text size={compact ? 14 : 16} style={styles.title} color={active ? accent : theme['c-font']}>{title}</Text>
                      <Text size={12} style={styles.hint} color={theme['c-font-label']}>{t(`setting_h_${id}`)}</Text>
                    </View>
                    {!compact && !!status[id] && (
                      <Text size={12} numberOfLines={1} style={styles.status} color={accent}>{status[id]}</Text>
                    )}
                    {!compact && <SvgIcon name="chevron-right" rawSize={18} color={theme['c-font-label']} />}
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  menu: { paddingHorizontal: 16, paddingBottom: 112 },
  rail: { paddingVertical: 12, paddingHorizontal: 8 },
  group: { marginBottom: 20 },
  heading: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginBottom: 7, fontWeight: '600' },
  card: { borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', paddingLeft: 14, gap: 12, alignItems: 'center' },
  compact: { paddingLeft: 8, gap: 7 },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minHeight: 68, flexDirection: 'row', alignItems: 'center', paddingRight: 10, paddingVertical: 12 },
  divider: { borderTopWidth: 0.5 },
  label: { flex: 1, paddingRight: 6 },
  title: { fontWeight: '600' },
  status: { maxWidth: '32%', fontWeight: '600' },
  hint: { marginTop: 4 },
})
