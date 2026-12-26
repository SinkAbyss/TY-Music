import { memo, useState } from 'react'
import { View } from 'react-native'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import { previewStatusBarLyric } from '@/core/desktopLyric'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import type { StatusBarLyricOptions } from '@/utils/nativeModules/lyricDesktop'
import { createStyle } from '@/utils/tools'
import Slider from '../../components/Slider'
import SubTitle from '../../components/SubTitle'
import { LyricColors } from './Theme'
import { HorizontalAlignment } from './TextPositionX'

const saveOption = <K extends keyof StatusBarLyricOptions>(
  name: K,
  value: StatusBarLyricOptions[K]
) => {
  void previewStatusBarLyric({ [name]: value })
  updateSetting({ [`desktopLyric.statusBar.${name}`]: value })
}

interface AdjustmentProps {
  name: 'xPercent' | 'yPx' | 'widthDp' | 'fontSize' | 'strokeDp'
  title: string
  min: number
  max: number
  step?: number
  unit: string
}

const Adjustment = ({ name, title, min, max, step = 1, unit }: AdjustmentProps) => {
  const theme = useTheme()
  const value = useSettingValue(`desktopLyric.statusBar.${name}` as const)
  const [preview, setPreview] = useState<number | null>(null)

  return (
    <SubTitle title={title}>
      <View style={styles.row}>
        <Text color={theme['c-primary-font']} style={styles.value}>
          {preview ?? value}
          {unit}
        </Text>
        <Slider
          minimumValue={min}
          maximumValue={max}
          step={step}
          value={value}
          onValueChange={(next) => {
            setPreview(next)
            void previewStatusBarLyric({ [name]: next })
          }}
          onSlidingComplete={(next) => {
            setPreview(null)
            saveOption(name, next)
          }}
        />
      </View>
    </SubTitle>
  )
}

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const textColor = useSettingValue('desktopLyric.statusBar.textColor')
  const strokeColor = useSettingValue('desktopLyric.statusBar.strokeColor')
  const align = useSettingValue('desktopLyric.statusBar.align')

  return (
    <>
      <Text size={13} color={theme['c-font-label']} style={[styles.tip, { backgroundColor: theme['c-primary-background'] }]}>
        {t('setting_lyric_desktop_status_tip')}
      </Text>
      <Adjustment
        name="xPercent"
        title={t('setting_lyric_desktop_status_x')}
        min={0}
        max={100}
        unit="%"
      />
      <Adjustment
        name="yPx"
        title={t('setting_lyric_desktop_status_y')}
        min={0}
        max={240}
        unit=" px"
      />
      <Adjustment
        name="widthDp"
        title={t('setting_lyric_desktop_status_width')}
        min={40}
        max={400}
        unit=" dp"
      />
      <Adjustment
        name="fontSize"
        title={t('setting_lyric_desktop_text_size')}
        min={8}
        max={24}
        unit=" sp"
      />
      <HorizontalAlignment value={align} change={(value) => saveOption('align', value)} />
      <SubTitle title={t('setting_lyric_desktop_theme')}>
        <LyricColors value={textColor} change={([color]) => saveOption('textColor', color)} />
      </SubTitle>
      <Adjustment
        name="strokeDp"
        title={t('setting_lyric_desktop_stroke')}
        min={0}
        max={3}
        step={0.25}
        unit=" dp"
      />
      <SubTitle title={t('setting_lyric_desktop_stroke_color')}>
        <LyricColors value={strokeColor} change={([color]) => saveOption('strokeColor', color)} />
      </SubTitle>
    </>
  )
})

const styles = createStyle({
  tip: {
    padding: 12,
    borderRadius: 12,
    marginVertical: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  value: {
    minWidth: 64,
  },
})
