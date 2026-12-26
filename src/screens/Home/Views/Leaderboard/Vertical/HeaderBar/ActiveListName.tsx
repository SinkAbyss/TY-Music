import { forwardRef, useImperativeHandle, useState } from 'react'
import { TouchableOpacity } from 'react-native'

import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'

export interface ActiveListNameProps {
  onShowBound: () => void
}
export interface ActiveListNameType {
  setBound: (id: string, name: string) => void
}

export default forwardRef<ActiveListNameType, ActiveListNameProps>(({ onShowBound }, ref) => {
  const theme = useTheme()
  let [currentListName, setCurrentListName] = useState('')

  useImperativeHandle(
    ref,
    () => ({
      setBound(id, name) {
        setCurrentListName(name)
      },
    }),
    []
  )

  return (
    <TouchableOpacity onPress={onShowBound} style={styles.currentList}>
      <SvgIcon name="rank-bars" size={24} color={theme['c-primary-font']} />
      <Text size={18} numberOfLines={1} style={styles.currentListText} color={theme['c-button-font']}>
        {currentListName}
      </Text>
      <SvgIcon name="chevron-down" size={16} color={theme['c-font-label']} />
    </TouchableOpacity>
  )
})

const styles = createStyle({
  currentList: { flex: 1, flexDirection: 'row', paddingLeft: 6, gap: 9, alignItems: 'center' },
  currentListText: { flexShrink: 1, fontWeight: '700' },
})
