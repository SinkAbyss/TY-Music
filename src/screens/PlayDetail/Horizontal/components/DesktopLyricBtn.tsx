import { useTheme } from '@/store/theme/hook'
import Btn from './Btn'
import { useSettingValue } from '@/store/setting/hook'
import DesktopLyricEnable, { type DesktopLyricEnableType } from '@/components/DesktopLyricEnable'
import { memo, useRef } from 'react'
import { toggleDesktopLyricLock } from '@/core/desktopLyric'
import { updateSetting } from '@/core/common'
import settingState from '@/store/setting/state'

export default memo(() => {
  const theme = useTheme()
  const enabledLyric = useSettingValue('desktopLyric.enable')
  const desktopLyricEnableRef = useRef<DesktopLyricEnableType>(null)
  const update = () => {
    desktopLyricEnableRef.current?.setEnabled(!enabledLyric)
  }
  const updateLock = () => {
    if (settingState.setting['desktopLyric.isSingleLine']) return
    const isLock = !settingState.setting['desktopLyric.isLock']
    void toggleDesktopLyricLock(isLock).then(() => {
      updateSetting({ 'desktopLyric.isLock': isLock })
    })
  }

  return (
    <>
      <Btn
        icon="lyric-lines"
        color={enabledLyric ? theme['c-primary-font'] : theme['c-font-label']}
        onPress={update}
        onLongPress={updateLock}
      />
      <DesktopLyricEnable ref={desktopLyricEnableRef} />
    </>
  )
})
