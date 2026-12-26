import { updateSetting } from '@/core/common'
import { setDesktopLyricColor } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { memo } from 'react'
import { StyleSheet, View, TouchableOpacity } from 'react-native'

import SubTitle from '../../components/SubTitle'

const themes = [
  ['#66ccff', 'rgba(0,0,0,0.6)'],
  ['#111827', '#ffffff'],
  ['#08e664', 'rgba(0,0,0,0.6)'],
  ['#fffa12', 'rgba(0,0,0,0.6)'],
  ['#019ce4', 'rgba(0,0,0,0.6)'],
  ['#ff1222', 'rgba(0,0,0,0.6)'],
  ['#ef6976', 'rgba(0,0,0,0.6)'],
  ['#c851d4', 'rgba(0,0,0,0.6)'],
  ['#ffa600', 'rgba(0,0,0,0.6)'],
  ['#000000', '#ffffff'],
  ['#ffffff', 'rgba(0,0,0,0.6)'],
] as const
type Theme = (typeof themes)[number]

export const LyricColors = ({ value, change }: { value: string; change: (color: Theme) => void }) => {
  const theme = useTheme()
  return (
    <View style={styles.list}>
      {themes.map((color) => (
        <TouchableOpacity
          key={color[0]}
          style={styles.item}
          activeOpacity={0.5}
          accessibilityRole="radio"
          accessibilityLabel={color[0]}
          accessibilityState={{ checked: value === color[0] }}
          onPress={() => change(color)}
        >
          <View
            style={[
              styles.colorContent,
              { borderColor: value === color[0] ? theme['c-primary-font'] : theme['c-border-background'] },
            ]}
          >
            <View style={[styles.image, { backgroundColor: color[0] }]} />
          </View>
        </TouchableOpacity>
      ))}
    </View>
  )
}

export default memo(() => {
  const t = useI18n()
  const value = useSettingValue('desktopLyric.style.lyricPlayedColor')

  const setThemeDesktopLyric = (color: Theme) => {
    void setDesktopLyricColor(null, color[0], color[1]).then(() => {
      updateSetting({
        'desktopLyric.style.lyricPlayedColor': color[0],
        'desktopLyric.style.lyricShadowColor': color[1],
      })
    })
  }

  return (
    <SubTitle title={t('setting_lyric_desktop_theme')}>
      <LyricColors value={value} change={setThemeDesktopLyric} />
    </SubTitle>
  )
})

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 44,
  },
  colorContent: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: 26,
    height: 26,
    borderRadius: 13,
    elevation: 1,
  },
})
