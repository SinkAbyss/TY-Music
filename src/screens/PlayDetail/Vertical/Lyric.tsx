import { memo, useMemo, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import {
  View,
  FlatList,
  type FlatListProps,
  type LayoutChangeEvent,
  type NativeSyntheticEvent,
  type NativeScrollEvent,
  TouchableOpacity,
  PanResponder,
} from 'react-native'
import { type Line, useLrcPlay, useLrcSet } from '@/plugins/lyric'
import { createStyle } from '@/utils/tools'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { AnimatedColorText } from '@/components/common/Text'
import OpticalBlur from '@/components/common/OpticalBlur'
import { setSpText } from '@/utils/pixelRatio'
import settingState from '@/store/setting/state'
import playerState from '@/store/player/state'
import { scrollTo } from '@/utils/scroll'
import { usePlayDetailPalette } from './components/CoverBackdrop'

type FlatListType = FlatListProps<Line>

interface LineProps {
  line: Line
  lineNum: number
  activeLine: number
  onLayout: (lineNum: number, height: number, width: number) => void
  onPress: (index: number) => void
}

const LrcLine = memo(
  ({ line, lineNum, activeLine, onLayout, onPress }: LineProps) => {
    const palette = usePlayDetailPalette()
    const lrcFontSize = useSettingValue('playDetail.vertical.style.lrcFontSize')
    const textAlign = useSettingValue('playDetail.style.align')
    const size = Math.max(lrcFontSize / 10, 12)
    const lineHeight = setSpText(size) * 1.44
    const distance = Math.abs(activeLine - lineNum)
    const isActive = distance === 0

    // Android 12+ 原生逐行 RenderEffect 光学高斯模糊：当前行锐利清晰，按距逐级虚化。
    const visualStyle = useMemo(() => {
      if (isActive) {
        return {
          mainColor: palette.textPrimary,
          subColor: palette.textSecondary,
          opacity: 1,
          blurRadius: 0,
          fontWeight: '700' as const,
        }
      }
      if (distance === 1) {
        return {
          mainColor: palette.textPrimary,
          subColor: palette.textSecondary,
          opacity: 0.56,
          blurRadius: 1.8,
          fontWeight: '500' as const,
        }
      }
      if (distance === 2) {
        return {
          mainColor: palette.textPrimary,
          subColor: palette.textSecondary,
          opacity: 0.34,
          blurRadius: 3.8,
          fontWeight: '400' as const,
        }
      }
      return {
        mainColor: palette.textPrimary,
        subColor: palette.textSecondary,
        opacity: 0.18,
        blurRadius: 6.0,
        fontWeight: '400' as const,
      }
    }, [isActive, distance, palette])

    const handleLayout = ({ nativeEvent }: LayoutChangeEvent) => {
      onLayout(lineNum, nativeEvent.layout.height, nativeEvent.layout.width)
    }

    const handlePress = useCallback(() => {
      onPress(lineNum)
    }, [onPress, lineNum])

    return (
      <TouchableOpacity activeOpacity={0.72} onPress={handlePress}>
        <View style={styles.line} onLayout={handleLayout}>
          <OpticalBlur blurRadius={visualStyle.blurRadius}>
            <AnimatedColorText
              style={{
                ...styles.lineText,
                textAlign,
                lineHeight,
                fontWeight: visualStyle.fontWeight,
              }}
              textBreakStrategy="simple"
              color={visualStyle.mainColor}
              opacity={visualStyle.opacity}
              size={isActive ? size + 1.5 : size}
            >
              {line.text}
            </AnimatedColorText>
            {line.extendedLyrics.map((lrc, index) => (
              <AnimatedColorText
                style={{
                  ...styles.lineTranslationText,
                  textAlign,
                  lineHeight: lineHeight * 0.82,
                }}
                textBreakStrategy="simple"
                key={index}
                color={visualStyle.subColor}
                opacity={visualStyle.opacity * 0.85}
                size={size * 0.74}
              >
                {lrc}
              </AnimatedColorText>
            ))}
          </OpticalBlur>
        </View>
      </TouchableOpacity>
    )
  },
  (prevProps, nextProps) => {
    const prevTier = Math.min(Math.abs(prevProps.activeLine - prevProps.lineNum), 3)
    const nextTier = Math.min(Math.abs(nextProps.activeLine - nextProps.lineNum), 3)
    return (
      prevProps.line === nextProps.line &&
      prevTier === nextTier &&
      prevProps.onPress === nextProps.onPress
    )
  },
)

const wait = async () => new Promise(resolve => setTimeout(resolve, 100))

function getScrollTarget(
  lineHeights: number[],
  index: number,
  spaceHeight: number,
  viewportHeight: number
) {
  let offset = spaceHeight
  for (let idx = 0; idx < index; idx++) {
    const h = lineHeights[idx]
    if (!Number.isFinite(h) || h <= 0) return null
    offset += h
  }
  const height = lineHeights[index]
  if (!Number.isFinite(height) || height <= 0) return null
  const target = offset + height / 2 - viewportHeight * 0.40
  return Number.isFinite(target) ? target : null
}

export default () => {
  const lyricLines = useLrcSet()
  const { line } = useLrcPlay()
  const flatListRef = useRef<FlatList>(null)
  const isPauseScrollRef = useRef(true)
  const scrollTimoutRef = useRef<NodeJS.Timeout | null>(null)
  const delayScrollTimeout = useRef<NodeJS.Timeout | null>(null)
  const firstSetLrcTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const lineRef = useRef({ line: 0, prevLine: 0 })
  const isFirstSetLrc = useRef(true)
  const scrollInfoRef = useRef<NativeSyntheticEvent<NativeScrollEvent>['nativeEvent'] | null>(null)
  const listLayoutInfoRef = useRef<{ spaceHeight: number; lineHeights: number[] }>({
    spaceHeight: 0,
    lineHeights: [],
  })
  const scrollCancelRef = useRef<(() => void) | null>(null)
  const isShowLyricProgressSetting = useSettingValue('playDetail.isShowLyricProgressSetting')

  const lrcFontSize = useSettingValue('playDetail.vertical.style.lrcFontSize')
  const showTranslation = useSettingValue('player.isShowLyricTranslation')
  const showRoma = useSettingValue('player.isShowLyricRoma')
  useLayoutEffect(() => {
    listLayoutInfoRef.current.lineHeights = []
  }, [lyricLines, lrcFontSize, showTranslation, showRoma])

  const initialDistanceRef = useRef(0)
  const initialFontSizeRef = useRef(0)

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: evt => evt.nativeEvent.touches.length === 2,
        onMoveShouldSetPanResponder: evt => evt.nativeEvent.touches.length === 2,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: evt => {
          if (evt.nativeEvent.touches.length === 2) {
            const dx = evt.nativeEvent.touches[0].pageX - evt.nativeEvent.touches[1].pageX
            const dy = evt.nativeEvent.touches[0].pageY - evt.nativeEvent.touches[1].pageY
            initialDistanceRef.current = Math.sqrt(dx * dx + dy * dy)
            initialFontSizeRef.current = settingState.setting['playDetail.vertical.style.lrcFontSize']
          }
        },
        onPanResponderMove: evt => {
          if (evt.nativeEvent.touches.length === 2 && initialDistanceRef.current > 0) {
            const dx = evt.nativeEvent.touches[0].pageX - evt.nativeEvent.touches[1].pageX
            const dy = evt.nativeEvent.touches[0].pageY - evt.nativeEvent.touches[1].pageY
            const distance = Math.sqrt(dx * dx + dy * dy)

            const scale = distance / initialDistanceRef.current
            let newSize = Math.round((initialFontSizeRef.current * scale) / 2) * 2
            newSize = Math.max(120, Math.min(newSize, 300))

            if (settingState.setting['playDetail.vertical.style.lrcFontSize'] !== newSize) {
              updateSetting({ 'playDetail.vertical.style.lrcFontSize': newSize })
            }
          }
        },
        onPanResponderRelease: () => {
          initialDistanceRef.current = 0
        },
        onPanResponderTerminate: () => {
          initialDistanceRef.current = 0
        },
      }),
    [],
  )

  const handleScrollToActive = (index = lineRef.current.line) => {
    const list = flatListRef.current
    if (index < 0 || !list) return
    const scrollInfo = scrollInfoRef.current
    if (scrollInfo && lineRef.current.line - lineRef.current.prevLine === 1) {
      const { lineHeights, spaceHeight } = listLayoutInfoRef.current
      const target = getScrollTarget(
        lineHeights,
        index,
        spaceHeight,
        scrollInfo.layoutMeasurement.height
      )
      if (target !== null) {
        try {
          scrollCancelRef.current = scrollTo(list, scrollInfo, target, 600, () => {
            scrollCancelRef.current = null
          })
          return
        } catch {}
      }
    }
    scrollCancelRef.current?.()
    scrollCancelRef.current = null
    try {
      list.scrollToIndex({ index, animated: true, viewPosition: 0.40 })
    } catch {}
  }

  const handleScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollInfoRef.current = nativeEvent
  }

  const handleScrollBeginDrag = () => {
    isPauseScrollRef.current = true
    if (delayScrollTimeout.current) {
      clearTimeout(delayScrollTimeout.current)
      delayScrollTimeout.current = null
    }
    if (scrollTimoutRef.current) {
      clearTimeout(scrollTimoutRef.current)
      scrollTimoutRef.current = null
    }
    if (scrollCancelRef.current) {
      scrollCancelRef.current()
      scrollCancelRef.current = null
    }
  }

  const onScrollEndDrag = () => {
    if (!isPauseScrollRef.current) return
    if (scrollTimoutRef.current) clearTimeout(scrollTimoutRef.current)
    scrollTimoutRef.current = setTimeout(() => {
      scrollTimoutRef.current = null
      isPauseScrollRef.current = false
      if (!playerState.isPlay) return
      handleScrollToActive()
    }, 3000)
  }

  useEffect(() => {
    return () => {
      if (delayScrollTimeout.current) clearTimeout(delayScrollTimeout.current)
      if (scrollTimoutRef.current) clearTimeout(scrollTimoutRef.current)
      if (firstSetLrcTimeoutRef.current) clearTimeout(firstSetLrcTimeoutRef.current)
      if (scrollCancelRef.current) scrollCancelRef.current()
    }
  }, [])

  useEffect(() => {
    lineRef.current.prevLine = 0
    lineRef.current.line = 0
    if (!flatListRef.current) return
    flatListRef.current.scrollToOffset({
      offset: 0,
      animated: false,
    })
    if (!lyricLines.length) return
    requestAnimationFrame(() => {
      if (isFirstSetLrc.current) {
        isFirstSetLrc.current = false
        if (firstSetLrcTimeoutRef.current) clearTimeout(firstSetLrcTimeoutRef.current)
        firstSetLrcTimeoutRef.current = setTimeout(() => {
          firstSetLrcTimeoutRef.current = null
          isPauseScrollRef.current = false
          handleScrollToActive()
        }, 100)
      } else {
        if (delayScrollTimeout.current) clearTimeout(delayScrollTimeout.current)
        delayScrollTimeout.current = setTimeout(() => {
          handleScrollToActive(0)
        }, 100)
      }
    })
  }, [lyricLines])

  useEffect(() => {
    if (line < 0) return
    lineRef.current.prevLine = lineRef.current.line
    lineRef.current.line = line
    if (!flatListRef.current || isPauseScrollRef.current) return

    if (line - lineRef.current.prevLine != 1) {
      handleScrollToActive()
      return
    }

    delayScrollTimeout.current = setTimeout(() => {
      delayScrollTimeout.current = null
      handleScrollToActive()
    }, 550)
  }, [line])

  const handleScrollToIndexFailed: FlatListType['onScrollToIndexFailed'] = info => {
    void wait().then(() => {
      handleScrollToActive(info.index)
    })
  }

  const handleLineLayout = useCallback<LineProps['onLayout']>((lineNum, height) => {
    listLayoutInfoRef.current.lineHeights[lineNum] = height
  }, [])

  const handleSpaceLayout = useCallback(({ nativeEvent }: LayoutChangeEvent) => {
    listLayoutInfoRef.current.spaceHeight = nativeEvent.layout.height
  }, [])

  const handleLinePress = useCallback(
    (index: number) => {
      if (!isShowLyricProgressSetting) return
      if (scrollTimoutRef.current) {
        clearTimeout(scrollTimoutRef.current)
        scrollTimoutRef.current = null
      }
      if (scrollCancelRef.current) {
        scrollCancelRef.current()
        scrollCancelRef.current = null
      }
      isPauseScrollRef.current = false
      const targetLine = lyricLines[index]
      if (targetLine) {
        global.app_event.setProgress(targetLine.time / 1000)
      }
      handleScrollToActive(index)
    },
    [isShowLyricProgressSetting, lyricLines],
  )

  const renderItem: FlatListType['renderItem'] = ({ item, index }) => (
    <LrcLine
      line={item}
      lineNum={index}
      activeLine={line}
      onLayout={handleLineLayout}
      onPress={handleLinePress}
    />
  )
  const getkey: FlatListType['keyExtractor'] = (item, index) => `${index}${item.text}`

  const spaceComponent = useMemo(
    () => <View style={styles.space} onLayout={handleSpaceLayout} />,
    [handleSpaceLayout],
  )

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <FlatList
        data={lyricLines}
        renderItem={renderItem}
        keyExtractor={getkey}
        style={styles.list}
        ref={flatListRef}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={spaceComponent}
        ListFooterComponent={spaceComponent}
        onScrollBeginDrag={handleScrollBeginDrag}
        onScrollEndDrag={onScrollEndDrag}
        fadingEdgeLength={110}
        initialNumToRender={Math.max(line + 10, 10)}
        onScrollToIndexFailed={handleScrollToIndexFailed}
        onScroll={handleScroll}
      />
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
    paddingLeft: 26,
    paddingRight: 26,
  },
  list: {
    flex: 1,
  },
  space: {
    paddingTop: '68%',
  },
  line: {
    paddingTop: 13,
    paddingBottom: 13,
  },
  lineText: {
    textAlign: 'left',
  },
  lineTranslationText: {
    textAlign: 'left',
    paddingTop: 5,
  },
})
