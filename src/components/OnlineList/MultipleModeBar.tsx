import { useMiniPlayerInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { useState, useRef, useCallback, useMemo, forwardRef, useImperativeHandle } from 'react'
import { Animated, View, TouchableOpacity } from 'react-native'

import Text from '@/components/common/Text'
import Button from '@/components/common/Button'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { scaleSizeH } from '@/utils/pixelRatio'

export type SelectMode = 'single' | 'range'

export const MULTI_SELECT_BAR_HEIGHT = scaleSizeH(52)

export interface MultipleModeBarProps {
  onSwitchMode: (mode: SelectMode) => void
  onSelectAll: (isAll: boolean) => void
  onExitSelectMode: () => void
  onDownload: () => void
}
export interface MultipleModeBarType {
  show: () => void
  setIsSelectAll: (isAll: boolean) => void
  setSwitchMode: (mode: SelectMode) => void
  exitSelectMode: () => void
}

export default forwardRef<MultipleModeBarType, MultipleModeBarProps>(
  ({ onSelectAll, onSwitchMode, onExitSelectMode, onDownload }, ref) => {
    // const isGetDetailFailedRef = useRef(false)
    const [visible, setVisible] = useState(false)
    const [animatePlayed, setAnimatPlayed] = useState(true)
    const animFade = useRef(new Animated.Value(0)).current
    const animTranslateY = useRef(new Animated.Value(0)).current
    const [selectMode, setSelectMode] = useState<SelectMode>('single')
    const [isSelectAll, setIsSelectAll] = useState(false)
    const theme = useTheme()
    const surface = useCardSurface()
    const bottom = useMiniPlayerInset()

    useImperativeHandle(ref, () => ({
      show() {
        handleShow()
      },
      setIsSelectAll(isAll) {
        setIsSelectAll(isAll)
      },
      setSwitchMode(mode: SelectMode) {
        setSelectMode(mode)
      },
      exitSelectMode() {
        handleHide()
      },
    }))

    const handleShow = useCallback(() => {
      // console.log('show List')
      setVisible(true)
      setAnimatPlayed(false)
      requestAnimationFrame(() => {
        animTranslateY.setValue(20)

        Animated.parallel([
          Animated.timing(animFade, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.timing(animTranslateY, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start(() => {
          setAnimatPlayed(true)
        })
      })
    }, [animFade, animTranslateY])

    const handleHide = useCallback(() => {
      setAnimatPlayed(false)
      Animated.parallel([
        Animated.timing(animFade, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(animTranslateY, {
          toValue: 20,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start((finished) => {
        if (!finished) return
        setVisible(false)
        setAnimatPlayed(true)
      })
    }, [animFade, animTranslateY])

    const animaStyle = useMemo(
      () => ({
        ...styles.container,
        bottom,
        height: MULTI_SELECT_BAR_HEIGHT,
        backgroundColor: surface,
        borderColor: theme['c-border-background'],
        opacity: animFade, // Bind opacity to animated value
        transform: [{ translateY: animTranslateY }],
      }),
      [animFade, animTranslateY, theme, surface, bottom]
    )

    const handleSelectAll = useCallback(() => {
      const selectAll = !isSelectAll
      setIsSelectAll(selectAll)
      onSelectAll(selectAll)
    }, [isSelectAll, onSelectAll])

    const component = useMemo(() => {
      return (
        <Animated.View style={animaStyle}>
          <View style={styles.switchBtn}>
            <Button
              onPress={() => {
                onSwitchMode('single')
              }}
              style={{
                ...styles.btn,
                backgroundColor:
                  selectMode == 'single' ? theme['c-button-background-selected'] : 'rgba(0,0,0,0)',
              }}
            >
              <Text size={13} numberOfLines={1} adjustsFontSizeToFit color={theme['c-button-font']}>{global.i18n.t('list_select_single')}</Text>
            </Button>
            <Button
              onPress={() => {
                onSwitchMode('range')
              }}
              style={{
                ...styles.btn,
                backgroundColor:
                  selectMode == 'range' ? theme['c-button-background-selected'] : 'rgba(0,0,0,0)',
              }}
            >
              <Text size={13} numberOfLines={1} adjustsFontSizeToFit color={theme['c-button-font']}>{global.i18n.t('list_select_range')}</Text>
            </Button>
          </View>

          <TouchableOpacity onPress={onDownload} style={styles.btn}>
            <Text size={13} numberOfLines={1} adjustsFontSizeToFit color={theme['c-button-font']}>{global.i18n.t('download')}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleSelectAll} style={styles.btn}>
            <Text size={13} numberOfLines={1} adjustsFontSizeToFit color={theme['c-button-font']}>
              {global.i18n.t(isSelectAll ? 'list_select_unall' : 'list_select_all')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onExitSelectMode} style={styles.btn}>
            <Text size={13} numberOfLines={1} adjustsFontSizeToFit color={theme['c-button-font']}>{global.i18n.t('list_select_cancel')}</Text>
          </TouchableOpacity>
        </Animated.View>
      )
    }, [
      animaStyle,
      selectMode,
      theme,
      handleSelectAll,
      isSelectAll,
      onExitSelectMode,
      onSwitchMode,
      onDownload,
    ])

    return !visible && animatePlayed ? null : component
  }
)

const styles = createStyle({
  container: {
    position: 'absolute',
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: 4,
    borderRadius: 18,
    borderWidth: 1,
    elevation: 3,
  },
  switchBtn: { flexDirection: 'row', flex: 2 },
  btn: {
    flex: 1,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
})
