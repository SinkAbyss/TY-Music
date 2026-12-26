import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import SubTitle from '../../components/SubTitle'
import Segments from '../Theme/Segments'

export default function AddMusicLocationType() {
  const t = useI18n()
  const value = useSettingValue('list.addMusicLocationType')
  return (
    <SubTitle title={t('setting_list_add_music_location_type')}>
      <Segments
        value={value}
        options={[
          { value: 'top', label: t('setting_list_add_music_location_type_top') },
          { value: 'bottom', label: t('setting_list_add_music_location_type_bottom') },
        ]}
        onChange={next => updateSetting({ 'list.addMusicLocationType': next })}
      />
    </SubTitle>
  )
}
