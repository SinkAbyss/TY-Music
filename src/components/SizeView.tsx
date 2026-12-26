import { memo, useCallback, useRef, useEffect } from 'react'
import { type LayoutChangeEvent, StyleSheet, View, StatusBar, Dimensions } from 'react-native'
import commonState from '@/store/common/state'
import settingState from '@/store/setting/state'
import { setStatusbarHeight } from '@/core/common'
import { windowSizeTools, getWindowSize } from '@/utils/windowSizeTools'

const getStatusbarHeight = (winHeight: number, layoutHeight: number) => {
  if (
    settingState.setting['common.alwaysKeepStatusbarHeight'] ||
    settingState.setting['common.hideStatusBar']
  ) {
    return StatusBar.currentHeight ?? 0
  }
  const height =
    parseFloat(winHeight.toFixed(2)) >= parseFloat(layoutHeight.toFixed(2))
      ? 0
      : (StatusBar.currentHeight ?? 0)

  return height
}

export default memo(
  () => {
    const currentHeightRef = useRef(commonState.statusbarHeight)
    const sizeRef = useRef([0, 0])
    const dimensionsChangedRef = useRef(true)
    const mountedRef = useRef(true)
    const reqSeqRef = useRef(0)
    const handleLayout = useCallback(
      ({
        nativeEvent: { layout },
      }: LayoutChangeEvent | { nativeEvent: { layout: { width: number; height: number } } }) => {
        // console.log('handleLayout')
        if (!dimensionsChangedRef.current) return
        dimensionsChangedRef.current = false
        const seq = ++reqSeqRef.current
        void getWindowSize().then((size) => {
          if (!mountedRef.current || seq !== reqSeqRef.current) return
          // console.log(layout, size)
          sizeRef.current = [size.height, layout.height]
          const height = getStatusbarHeight(size.height, layout.height)

          if (currentHeightRef.current != height) {
            currentHeightRef.current = height
            setStatusbarHeight(height)
          }
          // console.log(layout, size)
          const currentSize = windowSizeTools.getSize()
          if (currentSize.width != layout.width || currentSize.height != layout.height) {
            windowSizeTools.setWindowSize(layout.width, layout.height)
          }
        })
      },
      []
    )
    useEffect(() => {
      mountedRef.current = true
      // let timeout: NodeJS.Timeout | null = null
      const subscription = Dimensions.addEventListener('change', () => {
        dimensionsChangedRef.current = true
        // if (timeout) clearTimeout(timeout)
        // timeout = setTimeout(() => {
        //   timeout = null
        //   viewRef.current?.measureInWindow((x, y, width, height) => {
        //     handleLayout({ nativeEvent: { layout: { width, height } } })
        //   })
        // }, 100)
      })

      const handleSettingUpdate = (keys: Array<keyof LX.AppSetting>) => {
        // 导航栏改为透明贴底时，窗口可用高度会改变，系统屏幕尺寸可能仍相同。
        if (keys.includes('theme.miniPlayerStyle')) dimensionsChangedRef.current = true
        if (
          (!keys.includes('common.alwaysKeepStatusbarHeight') &&
            !keys.includes('common.hideStatusBar')) ||
          !sizeRef.current[1]
        ) {
          return
        }
        const height = getStatusbarHeight(sizeRef.current[0], sizeRef.current[1])

        if (currentHeightRef.current != height) {
          currentHeightRef.current = height
          setStatusbarHeight(height)
        }
      }
      global.state_event.on('configUpdated', handleSettingUpdate)

      return () => {
        mountedRef.current = false
        subscription.remove()
        global.state_event.off('configUpdated', handleSettingUpdate)
      }
    }, [])
    return <View style={StyleSheet.absoluteFill} onLayout={handleLayout} />
  },
  () => true
)
