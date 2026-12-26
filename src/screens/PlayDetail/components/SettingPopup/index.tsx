import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import Popup, { type PopupType, type PopupProps } from '@/components/common/Popup'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'

import SettingLyricProgress from './settings/SettingLyricProgress'
import SettingVolume from './settings/SettingVolume'
import SettingPlaybackRate from './settings/SettingPlaybackRate'
import SettingLrcFontSize from './settings/SettingLrcFontSize'
import SettingLrcAlign from './settings/SettingLrcAlign'
import SettingCoverSpin from './settings/SettingCoverSpin'

export interface SettingPopupProps extends Omit<PopupProps, 'children'> {
  direction: 'vertical' | 'horizontal'
}

export interface SettingPopupType {
  show: () => void
}

export default forwardRef<SettingPopupType, SettingPopupProps>(({ direction, ...props }, ref) => {
  const [visible, setVisible] = useState(false)
  const popupRef = useRef<PopupType>(null)
  const theme = useTheme()
  const card = [styles.card, { backgroundColor: theme['c-button-background'] }]
  const t = useI18n()

  useImperativeHandle(ref, () => ({
    show() {
      if (visible) popupRef.current?.setVisible(true)
      else {
        setVisible(true)
        requestAnimationFrame(() => {
          popupRef.current?.setVisible(true)
        })
      }
    },
  }))

  return visible ? (
    <Popup ref={popupRef} title={t('play_detail_setting_title')} {...props}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={card}>
          <SettingVolume />
          <SettingPlaybackRate />
        </View>
        <View style={card}>
          <SettingLrcFontSize direction={direction} />
          <SettingLrcAlign />
          <SettingLyricProgress />
        </View>
        <View style={card}>
          <SettingCoverSpin />
        </View>
      </ScrollView>
    </Popup>
  ) : null
})

const styles = StyleSheet.create({
  content: { paddingHorizontal: 14, paddingBottom: 24, gap: 12 },
  card: { borderRadius: 20, paddingVertical: 4 },
})
