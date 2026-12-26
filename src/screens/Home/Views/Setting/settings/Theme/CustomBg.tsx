import { useRef, useState } from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { replaceBackgroundImage } from '@/core/backgroundImage'
import { useTheme } from '@/store/theme/hook'
import { pickBackgroundImage } from '@/utils/nativeModules/utils'
import { toast } from '@/utils/tools'
import Slider from '../../components/Slider'
import SubTitle from '../../components/SubTitle'
import Segments from './Segments'

function ImageControls({
  uri,
  onPick,
  onClear,
}: {
  uri: string
  onPick: () => void
  onClear: () => void
}) {
  const theme = useTheme()
  const t = useI18n()
  return (
    <View style={styles.imageRow}>
      {uri ? (
        <Image
          style={styles.image}
          source={{ uri: uri.startsWith('/') ? 'file://' + uri : uri }}
          resizeMethod="resize"
        />
      ) : null}
      <TouchableOpacity accessibilityRole="button" style={[styles.action, { backgroundColor: theme['c-primary-background'] }]} onPress={onPick}>
        <SvgIcon name="folder" rawSize={19} color={theme['c-primary-font']} />
        <Text size={14} style={{ flexShrink: 1 }} color={theme['c-primary-font']}>
          {t(uri ? 'setting_theme_replace_image' : 'setting_theme_pick_image')}
        </Text>
      </TouchableOpacity>
      {uri ? (
        <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={onClear}>
          <Text size={14}>{t('setting_theme_clear_image')}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  )
}

function ImageSlider({ name, label }: { name: 'theme.blur' | 'theme.picOpacity' | 'theme.playerBlur' | 'theme.playerPicOpacity'; label: string }) {
  const theme = useTheme()
  const value = useSettingValue(name)
  const [draft, setDraft] = useState<number | null>(null)
  return (
    <View style={styles.sliderRow}>
      <Text size={13}>{label}</Text>
      <Slider
        value={value}
        minimumValue={0}
        maximumValue={100}
        step={1}
        onValueChange={setDraft}
        onSlidingComplete={(next) => {
          setDraft(null)
          if (value !== next) updateSetting({ [name]: next })
        }}
      />
      <Text size={13} style={styles.value} color={theme['c-primary-font']}>
        {draft ?? value}%
      </Text>
    </View>
  )
}

export default function CustomBg({ forPlayer = false }: { forPlayer?: boolean }) {
  const t = useI18n()
  const background = useSettingValue('theme.background')
  const player = useSettingValue('theme.playerBackground')
  const uri = useSettingValue(forPlayer ? 'theme.playerBgPicPath' : 'theme.customBgPicPath')
  const picking = useRef(false)

  const changeImage = async (action: 'pick' | 'clear') => {
    if (picking.current) return
    picking.current = true
    try {
      const uri = action === 'clear' ? '' : await pickBackgroundImage()
      if (uri !== null) await replaceBackgroundImage(forPlayer, uri)
    } catch {
      toast(t('setting_theme_pick_error'), 'long')
    } finally {
      picking.current = false
    }
  }

  return (
    <>
      <SubTitle title={t(forPlayer ? 'setting_player_wallpaper' : 'setting_theme_background')}>
        {!forPlayer && (
          <Segments
            value={background}
            options={[
              { value: 'default', label: t('setting_theme_default') },
              { value: 'custom', label: t('setting_theme_image') },
            ]}
            onChange={next => {
              if (next === 'custom' && !uri) void changeImage('pick')
              else updateSetting({ 'theme.background': next })
            }}
          />
        )}
        {(forPlayer || background === 'custom') && (
          <ImageControls
            uri={uri}
            onPick={() => void changeImage('pick')}
            onClear={() => void changeImage('clear')}
          />
        )}
        {forPlayer && !!uri && player !== 'custom' && (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.action}
            onPress={() => updateSetting({ 'theme.playerBackground': 'custom' })}
          >
            <Text>{t('setting_use_wallpaper')}</Text>
          </TouchableOpacity>
        )}
      </SubTitle>
      {!!uri && (forPlayer || background === 'custom') && (
        <SubTitle title={t('setting_theme_image_effects')}>
          <ImageSlider name={forPlayer ? 'theme.playerBlur' : 'theme.blur'} label={t('setting_theme_blur')} />
          <ImageSlider name={forPlayer ? 'theme.playerPicOpacity' : 'theme.picOpacity'} label={t('setting_theme_mask')} />
        </SubTitle>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  imageRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  image: { width: 56, height: 72, borderRadius: 12 },
  action: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, justifyContent: 'center', paddingHorizontal: 10, flexShrink: 1 },
  sliderRow: { flexDirection: 'row', alignItems: 'center', minHeight: 42 },
  value: { width: 50, textAlign: 'right', fontVariant: ['tabular-nums'] },
})
