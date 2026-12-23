import { memo, useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import CheckBox from '@/components/common/CheckBox'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { type StartupTabSetting } from '@/screens/Home/tabs'

const LIST: ReadonlyArray<{
  id: StartupTabSetting
  name:
    | 'setting_startup_tab_last'
    | 'tab_discover'
    | 'tab_netease'
    | 'tab_library'
    | 'tab_mine'
}> = [
  { id: 'last', name: 'setting_startup_tab_last' },
  { id: 'discover', name: 'tab_discover' },
  { id: 'netease', name: 'tab_netease' },
  { id: 'library', name: 'tab_library' },
  { id: 'mine', name: 'tab_mine' },
]

const Item = ({ id, label }: { id: StartupTabSetting; label: string }) => {
  const startupTab = useSettingValue('common.startupTab')
  const isActive = (startupTab ?? 'last') === id
  return (
    <CheckBox
      marginRight={8}
      check={isActive}
      label={label}
      onChange={() => {
        updateSetting({ 'common.startupTab': id })
      }}
      need
    />
  )
}

export default memo(() => {
  const t = useI18n()
  const list = useMemo(
    () => LIST.map(item => ({ id: item.id, name: t(item.name) })),
    [t],
  )

  return (
    <SubTitle title={t('setting_startup_tab')}>
      <View style={styles.list}>
        {list.map(({ id, name }) => (
          <Item key={id} id={id} label={name} />
        ))}
      </View>
    </SubTitle>
  )
})

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
})
