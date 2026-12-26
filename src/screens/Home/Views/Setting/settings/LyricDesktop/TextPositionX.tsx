import { memo } from 'react'


import SubTitle from '../../components/SubTitle'
import Segments from '../Theme/Segments'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { setDesktopLyricTextPosition } from '@/core/desktopLyric'
import { updateSetting } from '@/core/common'

type X_TYPE = LX.AppSetting['desktopLyric.textPosition.x']

const X_LIST = ['left', 'center', 'right'] as const

export const HorizontalAlignment = ({
  value,
  change,
}: {
  value: X_TYPE
  change: (id: X_TYPE) => void
}) => {
  const t = useI18n()
  return (
    <SubTitle title={t('setting_lyric_desktop_text_x')}>
      <Segments
        value={value}
        options={X_LIST.map(id => ({ value: id, label: t(`setting_lyric_desktop_text_x_${id}`) }))}
        onChange={change}
      />
    </SubTitle>
  )
}

export default memo(() => {
  const value = useSettingValue('desktopLyric.textPosition.x')
  const setPosition = (id: X_TYPE) => {
    void setDesktopLyricTextPosition(id, null).then(() => {
      updateSetting({ 'desktopLyric.textPosition.x': id })
    })
  }

  return <HorizontalAlignment value={value} change={setPosition} />
})
