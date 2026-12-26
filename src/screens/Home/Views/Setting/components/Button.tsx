import { memo } from 'react'
import Button, { type BtnProps } from '@/components/common/Button'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'

export default memo(({ children, style, icon, ...props }: BtnProps & { icon?: string }) => {
  const theme = useTheme()
  return (
    <Button
      accessibilityRole="button"
      {...props}
      style={[{
        flexGrow: 1, flexShrink: 1, minHeight: 46, paddingHorizontal: 12, paddingVertical: 10,
        alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7,
        borderRadius: 14, overflow: 'hidden', backgroundColor: theme['c-primary-background'],
      }, style]}
    >
      {icon && <SvgIcon name={icon} rawSize={19} color={theme['c-button-font']} />}
      <Text size={14} color={theme['c-button-font']} style={{ flexShrink: 1, textAlign: 'center', fontWeight: '600' }}>
        {children}
      </Text>
    </Button>
  )
})
