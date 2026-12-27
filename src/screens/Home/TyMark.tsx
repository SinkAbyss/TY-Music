import { useTheme } from '@/store/theme/hook'
import Svg, { Path } from 'react-native-svg'
import { scaleSizeW } from '@/utils/pixelRatio'

export default function TyMark({ size }: { size: number }) {
  const theme = useTheme()
  const width = scaleSizeW(size)
  return (
    <Svg width={width} height={width} viewBox="0 0 100 100">
      <Path fill={theme.isMonochrome ? theme['c-primary'] : '#299FF3'} d="M12 39 C20 21 40 22 61 28 C72 8 88 10 91 18 C95 29 80 42 56 38 L48 72 C45 87 23 96 16 85 C9 73 27 60 41 65 L46 36 C36 35 25 38 17 44 C12 47 8 44 12 39 Z M65 30 C74 31 87 26 83 20 C80 16 71 22 65 30 Z M23 10 Q24 16 30 17 Q24 18 23 24 Q22 18 16 17 Q22 16 23 10 Z" />
    </Svg>
  )
}
