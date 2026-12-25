import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import ImageBackground from '@/components/common/ImageBackground'
import { useWindowSize } from '@/utils/hooks'
import { defaultHeaders } from './common/Image'
import SizeView from './SizeView'
import { useBgPic } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'

interface Props {
  children: React.ReactNode
}

// 毛玻璃快照直接绘制背景，需把遮罩透明度合入颜色。
function getMaskStyle(color: string, opacity: number) {
  const value = color.trim()
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(value)
  if (hex) {
    const digits = hex[1].length === 3 ? hex[1].replace(/./g, '$&$&') : hex[1]
    const rgb = parseInt(digits, 16)
    return { backgroundColor: `rgba(${rgb >> 16}, ${(rgb >> 8) & 255}, ${rgb & 255}, ${opacity})` }
  }

  const rgb = /^(rgba?)\(([^)]+)\)$/i.exec(value)
  if (rgb) {
    const parts = rgb[2].split(',').map(part => part.trim())
    const [r, g, b, a = 1] = parts.map(Number)
    if (
      parts.length === (rgb[1].toLowerCase() === 'rgba' ? 4 : 3) &&
      parts.every(part => /^\d*\.?\d+$/.test(part)) &&
      [r, g, b].every(channel => channel <= 255) &&
      a <= 1
    ) {
      return { backgroundColor: `rgba(${r}, ${g}, ${b}, ${a * opacity})` }
    }
  }
  return { backgroundColor: color, opacity }
}

export default ({ children }: Props) => {
  const theme = useTheme()
  const windowSize = useWindowSize()
  const dynamicPic = useBgPic()
  const customBgPicPath = useSettingValue('theme.customBgPicPath')
  const rawPic = customBgPicPath || dynamicPic
  const pic = rawPic
    ? rawPic.startsWith('/')
      ? `file://${rawPic}`
      : rawPic
    : ''
  const picOpacity = useSettingValue('theme.picOpacity')
  const blur = useSettingValue('theme.blur')

  const contentComponent = useMemo(() => {
    const isLocalFile = pic.startsWith('file://')
    const bgSource = pic
      ? isLocalFile
        ? { uri: pic }
        : { uri: pic, headers: defaultHeaders }
      : theme['bg-image']

    return (
      <View style={styles.root}>
        <ImageBackground
          style={[
            StyleSheet.absoluteFill,
            {
              width: windowSize.width,
              height: windowSize.height,
              backgroundColor: theme['c-content-background'],
            },
          ]}
          source={bgSource}
          resizeMode="cover"
          blurRadius={pic ? blur : undefined}
        >
          {pic ? (
            <View
              style={{
                flex: 1,
                flexDirection: 'column',
                ...getMaskStyle(theme['c-content-background'], picOpacity / 100),
              }}
            />
          ) : null}
        </ImageBackground>
        <View
          style={{
            flex: 1,
            flexDirection: 'column',
            backgroundColor: pic || theme['bg-image'] ? undefined : theme['c-main-background'],
          }}
        >
          {children}
        </View>
      </View>
    )
  }, [children, pic, theme, windowSize.height, windowSize.width, blur, picOpacity])

  return (
    <>
      <SizeView />
      {contentComponent}
    </>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
})
