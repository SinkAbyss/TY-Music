import { useMemo } from 'react'
import { useSettingValue } from '@/store/setting/hook'
import { visibleMenus } from './navOrder'

export function useVisibleMenus() {
  const status = useSettingValue('common.navStatus')
  const order = useSettingValue('common.navOrder')
  const hidden = useSettingValue('common.hideNeteaseGroup')
  return useMemo(() => visibleMenus(order, status, hidden), [order, status, hidden])
}
