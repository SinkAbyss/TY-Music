import { useRef, useState } from 'react'
import { Image, StyleSheet, TouchableOpacity, View } from 'react-native'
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
      <TouchableOpacity accessibilityRole="button" style={styles.action} onPress={onPick}>
        <Text size={14} color={theme['c-primary-font']}>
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

function ImageSlider({ name, label }: { name: 'theme.blur' | 'theme.picOpacity'; label: string }) {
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

export default function CustomBg() {
  const t = useI18n()
  const background = useSettingValue('theme.background')
  const player = useSettingValue('theme.playerBackground')
  const appImage = useSettingValue('theme.customBgPicPath')
  const playerImage = useSettingValue('theme.playerBgPicPath')
  const picking = useRef(false)

  const changeImage = async (forPlayer: boolean, action: 'pick' | 'clear') => {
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

  const usesImage =
    background === 'cover' ||
    (background === 'custom' && !!appImage) ||
    (player === 'custom' && !!playerImage)

  return (
    <>
      <SubTitle title={t('setting_theme_background')}>
        <Segments
          value={background}
          options={[
            { value: 'default', label: t('setting_theme_default') },
            { value: 'custom', label: t('setting_theme_image') },
            { value: 'cover', label: t('setting_theme_cover') },
          ]}
          onChange={(next) => {
            if (next === 'custom' && !appImage) void changeImage(false, 'pick')
            else updateSetting({ 'theme.background': next })
          }}
        />
        {background === 'custom' && (
          <ImageControls
            uri={appImage}
            onPick={() => void changeImage(false, 'pick')}
            onClear={() => void changeImage(false, 'clear')}
          />
        )}
      </SubTitle>
      <SubTitle title={t('setting_theme_player_background')}>
        <Segments
          value={player}
          options={[
            { value: 'flow', label: t('setting_theme_flow') },
            { value: 'theme', label: t('setting_theme_follow') },
            { value: 'custom', label: t('setting_theme_image') },
          ]}
          onChange={(next) => {
            if (next === 'custom' && !playerImage) void changeImage(true, 'pick')
            else updateSetting({ 'theme.playerBackground': next })
          }}
        />
        {player === 'custom' && (
          <ImageControls
            uri={playerImage}
            onPick={() => void changeImage(true, 'pick')}
            onClear={() => void changeImage(true, 'clear')}
          />
        )}
      </SubTitle>
      {usesImage ? (
        <SubTitle title={t('setting_theme_image_effects')}>
          <ImageSlider name="theme.blur" label={t('setting_theme_blur')} />
          <ImageSlider name="theme.picOpacity" label={t('setting_theme_mask')} />
        </SubTitle>
      ) : null}
    </>
  )
}

const styles = StyleSheet.create({
  imageRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  image: { width: 54, height: 40, borderRadius: 9 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6, flexShrink: 1 },
  sliderRow: { flexDirection: 'row', alignItems: 'center', minHeight: 42 },
  value: { width: 50, textAlign: 'right', fontVariant: ['tabular-nums'] },
})
