import { View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { TRY_QUALITYS_LIST } from '@/core/music/utils'

const qualities = [...TRY_QUALITYS_LIST, '128k' as const].reverse()

export default function PlayHighQuality() {
  const t = useI18n()
  const value = useSettingValue('player.playQuality')
  return (
    <SubTitle title={t('setting_play_play_quality')}>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {qualities.map(q => (
          <View key={q} style={{ width: '48%' }}>
            <CheckBoxItem
              need
              check={q === value}
              label={t(q)}
              onChange={() => updateSetting({ 'player.playQuality': q })}
            />
          </View>
        ))}
      </View>
    </SubTitle>
  )
}
