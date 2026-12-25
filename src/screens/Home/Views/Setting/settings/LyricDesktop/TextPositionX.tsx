import { memo } from 'react'

import { View } from 'react-native'

import SubTitle from '../../components/SubTitle'
import CheckBox from '@/components/common/CheckBox'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { setDesktopLyricTextPosition } from '@/core/desktopLyric'
import { createStyle } from '@/utils/tools'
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
      <View style={styles.list}>
        {X_LIST.map((id) => (
          <CheckBox
            key={id}
            marginBottom={3}
            check={value === id}
            label={t(`setting_lyric_desktop_text_x_${id}`)}
            onChange={() => change(id)}
            need
          />
        ))}
      </View>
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

const styles = createStyle({
  list: {
    flexGrow: 0,
    flexShrink: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
})
