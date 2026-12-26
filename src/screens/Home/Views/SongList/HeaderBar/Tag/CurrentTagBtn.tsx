import { SvgIcon } from '@/components/common/SvgIcon'
import { useTheme } from '@/store/theme/hook'
import Button from '@/components/common/Button'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { forwardRef, useImperativeHandle, useState } from 'react'

export interface CurrentTagBtnProps {
  onShowList: () => void
}

export interface CurrentTagBtnType {
  setCurrentTagInfo: (name: string) => void
}

export default forwardRef<CurrentTagBtnType, CurrentTagBtnProps>(({ onShowList }, ref) => {
  const theme = useTheme()
  const t = useI18n()
  const [name, setName] = useState('')

  useImperativeHandle(ref, () => ({
    setCurrentTagInfo(name) {
      setName(name)
    },
  }))

  return (
    <Button style={styles.btn} onPress={onShowList}>
      <SvgIcon name="sliders" size={15} color={theme['c-primary-font']} />
      <Text size={13} style={styles.sourceMenu} numberOfLines={1}>{name || t('songlist_tag_default')}</Text>
    </Button>
  )
})

const styles = createStyle({
  btn: { flexDirection: 'row', gap: 5, alignItems: 'center', paddingHorizontal: 6, maxWidth: '30%' },
  sourceMenu: { flexShrink: 1, fontWeight: '600' },
})
