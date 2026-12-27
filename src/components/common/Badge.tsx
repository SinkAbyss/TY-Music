import { memo } from 'react'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'

const colors = {
  normal: ['#21537F', '#E1F1FF', '#ACE1FF', '#18364F'],
  secondary: ['#6737A4', '#F1E7FF', '#E0C4FF', '#40295B'],
  tertiary: ['#006052', '#D6F8EF', '#91ECDC', '#143E38'],
  sq: ['#814600', '#FFF0CC', '#FFDA87', '#4D340E'],
  hq: ['#154EAC', '#E3EFFF', '#B6D5FF', '#183462'],
  vip: ['#A11A42', '#FFE5EE', '#FFBBD4', '#562139'],
}

export type BadgeType = keyof typeof colors

export default memo(({ type = 'normal', children }: { type?: BadgeType; children: string }) => {
  const theme = useTheme()
  const index = theme.isDark ? 2 : 0
  const useAccent = theme.isMonochrome || type === 'normal'
  const palette = colors[type]
  return (
    <Text
      size={10}
      numberOfLines={1}
      adjustsFontSizeToFit
      color={useAccent ? theme['c-primary-font'] : palette[index]}
      style={{
        flexShrink: 1, alignSelf: 'center', marginRight: 5, paddingHorizontal: 5, paddingVertical: 1,
        borderRadius: 5, fontWeight: '700', backgroundColor: useAccent ? theme['c-primary-background-active'] : palette[index + 1],
      }}
    >
      {children}
    </Text>
  )
})
