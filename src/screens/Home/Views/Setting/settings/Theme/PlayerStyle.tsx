import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Animated, Easing, Image, StyleSheet, Switch, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { defaultHeaders } from '@/components/common/Image'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useHorizontalMode } from '@/utils/hooks'
import { toast } from '@/utils/tools'
import {
  PlayerBackdrop,
  usePlayDetailPalette,
  usePlayerArtwork,
  usesImmersiveBackdropCover,
} from '@/screens/PlayDetail/Vertical/components/CoverBackdrop'
import { type OpenSubPage } from '../../Main'

type PlayerStyle = LX.AppSetting['playDetail.style']
type Artwork = ReturnType<typeof usePlayerArtwork>

const tones = [
  ['lightFlow', 'sun'],
  ['darkFlow', 'moon'],
  ['followUi', 'phone'],
] as const

export function PlayerAppearance({ open }: { open: OpenSubPage }) {
  const theme = useTheme()
  const t = useI18n()
  const background = useSettingValue('theme.playerBackground')
  const wallpaper = useSettingValue('theme.playerBgPicPath')
  const applied = useSettingValue('playDetail.style')
  const entries = [
    ['player_style', t(`setting_style_${applied}`)],
    ['player_wallpaper', t(background === 'custom' && wallpaper ? 'setting_wallpaper_set' : 'setting_wallpaper_unset')],
  ] as const
  return (
    <>
      <View style={styles.tones} accessibilityRole="radiogroup">
        {tones.map(([tone, icon]) => {
          const active = background === tone
          const color = active ? theme['c-primary-font'] : theme['c-font']
          return (
            <TouchableOpacity
              key={tone}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => updateSetting({ 'theme.playerBackground': tone })}
              style={[styles.tone, {
                borderColor: active ? theme['c-primary'] : theme['c-border-background'],
                backgroundColor: active ? theme['c-primary-background-active'] : theme['c-button-background'],
              }]}
            >
              <SvgIcon name={icon} size={22} color={color} />
              <Text size={13} color={color} style={styles.center}>{t(`setting_tone_${tone}`)}</Text>
            </TouchableOpacity>
          )
        })}
      </View>
      {entries.map(([page, value]) => (
        <TouchableOpacity key={page} accessibilityRole="button" style={styles.row} onPress={() => open(page)}>
          <Text style={styles.fill}>{t(`setting_${page}`)}</Text>
          <Text size={14} color={theme['c-font-label']}>{value}</Text>
          <SvgIcon name="chevron-right" size={16} color={theme['c-font-label']} />
        </TouchableOpacity>
      ))}
    </>
  )
}

function PreviewContent({ artwork, style, width, small, coverSpin }: {
  artwork: Artwork
  style: PlayerStyle
  width: number
  small: boolean
  coverSpin: boolean
}) {
  const t = useI18n()
  const palette = usePlayDetailPalette()
  const { coverUrl, musicInfo, background, customBgPicPath } = artwork
  const immersive = usesImmersiveBackdropCover(style, background, customBgPicPath, coverUrl)
  const ink = palette.textPrimary
  const size = width * 0.8
  const radius = style === 'circle' ? size / 2 : width * 0.055
  const spinValue = useRef(new Animated.Value(0)).current
  const spinPreview = style === 'circle' && !small
  useLayoutEffect(() => {
    if (!spinPreview) return
    if (!coverSpin) {
      // 立即停止循环，沿较短方向回正，避免快转近一整圈。
      let cancelled = false
      spinValue.stopAnimation(value => {
        if (cancelled || value === 0) return
        Animated.timing(spinValue, {
          toValue: Math.round(value),
          duration: 180,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished && !cancelled) spinValue.setValue(0)
        })
      })
      return () => {
        cancelled = true
        spinValue.stopAnimation()
      }
    }

    spinValue.setValue(0)
    const loop = Animated.loop(Animated.timing(spinValue, {
      toValue: 1,
      duration: 25000,
      easing: Easing.linear,
      useNativeDriver: true,
    }))
    loop.start()
    return () => loop.stop()
  }, [spinPreview, coverSpin, spinValue])

  const spin = useMemo(() => spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  }), [spinValue])
  return (
    <View style={styles.fill} pointerEvents="none">
      <View style={{ position: 'absolute', left: width * 0.06, top: width * 0.06 }}>
        <SvgIcon name="chevron-down" rawSize={width * 0.075} color={ink} />
      </View>
      <View style={styles.artArea}>
        {!immersive && (
          <Animated.View style={[styles.cover, {
            width: size, height: size, borderRadius: radius,
            backgroundColor: palette.surfaceGlassStrong,
            transform: spinPreview ? [{ rotate: spin }] : [],
          }]}>
            {coverUrl ? (
              <Image
                source={{ uri: coverUrl.startsWith('/') ? 'file://' + coverUrl : coverUrl, headers: defaultHeaders }}
                style={StyleSheet.absoluteFill}
                resizeMethod="resize"
              />
            ) : (
              <View style={[styles.record, { width: size * 0.88, height: size * 0.88, borderRadius: size }]}>
                {[0.78, 0.69, 0.6].map(r => (
                  <View key={r} style={[styles.groove, { width: size * r, height: size * r, borderRadius: size }]} />
                ))}
                {spinPreview && <View style={styles.discMark} />}
                <View style={[styles.label, { width: size * 0.33, height: size * 0.33, borderRadius: size }]}>
                  <SvgIcon name="album-disc" rawSize={size * 0.18} color="#143857" />
                </View>
              </View>
            )}
          </Animated.View>
        )}
      </View>
      <View style={styles.meta}>
        <Text numberOfLines={1} color={ink} style={{ fontSize: width * 0.068, fontWeight: '700' }}>
          {musicInfo?.name || t('setting_theme_preview_song')}
        </Text>
        <Text numberOfLines={1} color={palette.textSecondary} style={{ fontSize: width * 0.05 }}>
          {musicInfo?.singer || t('setting_theme_preview_artist')}
        </Text>
        <View style={[styles.track, { backgroundColor: palette.trackBg, marginVertical: width * 0.075 }]}>
          <View style={[styles.progress, { backgroundColor: palette.trackFill }]} />
        </View>
        <View style={styles.controls}>
          <SvgIcon name="skip-prev" rawSize={width * 0.09} color={ink} />
          <View style={[styles.play, { width: width * 0.2, height: width * 0.2, backgroundColor: palette.surfaceGlassStrong }]}>
            <SvgIcon name="play-solid" rawSize={width * 0.1} color={ink} />
          </View>
          <SvgIcon name="skip-next" rawSize={width * 0.09} color={ink} />
        </View>
      </View>
    </View>
  )
}

function Preview({ artwork, style, small = false, dynamicFlow, immersiveAutoTone, coverSpin = false }: {
  artwork: Artwork
  style: PlayerStyle
  small?: boolean
  dynamicFlow?: boolean
  immersiveAutoTone?: boolean
  coverSpin?: boolean
}) {
  const [width, setWidth] = useState(0)
  return (
    <View style={styles.preview} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <PlayerBackdrop
          artwork={artwork} style={style} width={width} height={width * 1.8} paused={small}
          dynamicFlow={dynamicFlow} immersiveAutoTone={immersiveAutoTone}
        >
          <PreviewContent artwork={artwork} style={style} width={width} small={small} coverSpin={coverSpin} />
        </PlayerBackdrop>
      )}
    </View>
  )
}

export function StylePicker({ open }: { open: OpenSubPage }) {
  const t = useI18n()
  const theme = useTheme()
  const horizontal = useHorizontalMode()
  const artwork = usePlayerArtwork()
  const applied = useSettingValue('playDetail.style')
  return (
    <View style={styles.grid}>
      {horizontal && (
        <Text size={13} color={theme['c-font-label']} style={styles.hint}>
          {t('setting_style_portrait_hint')}
        </Text>
      )}
      {(['default', 'circle', 'immersive'] as const).map(style => {
        const active = style === applied
        return (
          <TouchableOpacity
            key={style}
            accessibilityRole="button"
            accessibilityLabel={t(`setting_style_${style}`)}
            accessibilityState={{ selected: active }}
            onPress={() => open({ style })}
            style={[styles.card, { borderColor: active ? theme['c-primary'] : theme['c-border-background'] }]}
          >
            <Preview artwork={artwork} style={style} small />
            <View style={styles.caption}>
              <Text color={active ? theme['c-primary-font'] : theme['c-font']}>{t(`setting_style_${style}`)}</Text>
              {active && <Text color={theme['c-primary-font']} size={18}>✓</Text>}
            </View>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

export function StyleDetail({ style }: { style: PlayerStyle }) {
  const t = useI18n()
  const theme = useTheme()
  const artwork = usePlayerArtwork()
  const current = useSettingValue('playDetail.style') === style
  const savedFlow = useSettingValue('playDetail.dynamicFlow')
  const savedAutoTone = useSettingValue('playDetail.immersiveAutoTone')
  const savedSpin = useSettingValue('playDetail.isCoverSpin')
  const [draft, setDraft] = useState({ dynamicFlow: savedFlow, immersiveAutoTone: savedAutoTone, coverSpin: true })
  useLayoutEffect(() => {
    setDraft({ dynamicFlow: savedFlow, immersiveAutoTone: savedAutoTone, coverSpin: true })
  }, [style, savedFlow, savedAutoTone])
  const dynamicFlow = current ? savedFlow : draft.dynamicFlow
  const immersiveAutoTone = current ? savedAutoTone : draft.immersiveAutoTone
  const coverSpin = current ? savedSpin : draft.coverSpin
  return (
    <>
      <View style={styles.large}>
        <Preview
          artwork={artwork} style={style} dynamicFlow={dynamicFlow}
          immersiveAutoTone={immersiveAutoTone} coverSpin={coverSpin}
        />
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ selected: current, disabled: current }}
        disabled={current}
        onPress={() => {
          updateSetting({
            'playDetail.style': style,
            'playDetail.dynamicFlow': dynamicFlow,
            ...(style === 'immersive' && { 'playDetail.immersiveAutoTone': immersiveAutoTone }),
            ...(style === 'circle' && { 'playDetail.isCoverSpin': coverSpin }),
          })
          toast(t('setting_style_applied'))
        }}
        style={[styles.apply, { backgroundColor: current ? theme['c-button-background'] : theme['c-primary-background-active'] }]}
      >
        <Text color={theme['c-primary-font']}>
          {current && '✓  '}{t(current ? 'setting_style_current' : 'setting_style_apply')}
        </Text>
      </TouchableOpacity>
      <View style={styles.row}>
        <Text style={styles.fill}>{t('setting_dynamic_flow')}</Text>
        <Switch
          accessibilityLabel={t('setting_dynamic_flow')}
          value={dynamicFlow}
          onValueChange={value => {
            if (current) updateSetting({ 'playDetail.dynamicFlow': value })
            else setDraft(prev => ({ ...prev, dynamicFlow: value }))
          }}
        />
      </View>
      {style === 'circle' && (
        <View style={styles.row}>
          <Text style={styles.fill}>{t('play_detail_cover_spin')}</Text>
          <Switch
            accessibilityLabel={t('play_detail_cover_spin')}
            value={coverSpin}
            onValueChange={value => {
              if (current) updateSetting({ 'playDetail.isCoverSpin': value })
              else setDraft(prev => ({ ...prev, coverSpin: value }))
            }}
          />
        </View>
      )}
      {style === 'immersive' && (
        <View style={styles.row}>
          <Text style={styles.fill}>{t('setting_auto_tone')}</Text>
          <Switch
            accessibilityLabel={t('setting_auto_tone')}
            value={immersiveAutoTone}
            onValueChange={value => {
              if (current) updateSetting({ 'playDetail.immersiveAutoTone': value })
              else setDraft(prev => ({ ...prev, immersiveAutoTone: value }))
            }}
          />
        </View>
      )}
    </>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  tones: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  tone: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 8, gap: 7, minHeight: 80, borderWidth: 1, borderRadius: 15 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 8, paddingHorizontal: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14, paddingTop: 8 },
  hint: { width: '100%' },
  card: { width: '48%', borderRadius: 18, padding: 4, borderWidth: 2 },
  caption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, minHeight: 40 },
  large: { width: '74%', maxWidth: 275, alignSelf: 'center', marginTop: 8 },
  preview: { aspectRatio: 1 / 1.8, borderRadius: 14, overflow: 'hidden', width: '100%' },
  artArea: { height: '61%', alignItems: 'center', justifyContent: 'center' },
  cover: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  record: { backgroundColor: '#172237', alignItems: 'center', justifyContent: 'center' },
  discMark: { position: 'absolute', top: '16%', width: 5, height: 5, borderRadius: 3, backgroundColor: '#96DBF9' },
  groove: { position: 'absolute', borderWidth: 1, borderColor: '#344259' },
  label: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#96DBF9' },
  meta: { paddingHorizontal: '9%' },
  track: { height: 2, borderRadius: 1 },
  progress: { height: 2, width: '36%', borderRadius: 1 },
  controls: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center' },
  play: { alignItems: 'center', justifyContent: 'center', borderRadius: 64 },
  apply: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginVertical: 16, borderRadius: 24 },
})
