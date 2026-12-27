import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { View, PanResponder } from 'react-native'
import { createStyle } from '@/utils/tools'
import { HomeControlContext } from '@/screens/Home/HomeInteractionContext'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW, scaleSizeH } from '@/utils/pixelRatio'
import { useDrag } from '@/utils/hooks'
import playerState from '@/store/player/state'
import { Icon } from '@/components/common/Icon'
// import { AppColors } from '@/theme'

const DefaultBar = memo(({ color, height }: { color?: string; height: number }) => {
  const theme = useTheme()

  return (
    <View
      style={{
        ...styles.progressBar,
        height,
        backgroundColor: color ?? theme['c-primary-light-300-alpha-800'],
        position: 'absolute',
        width: '100%',
        left: 0,
        top: 0,
      }}
    ></View>
  )
})

const BufferedBar = memo(({ progress, color, height }: { progress: number; color?: string; height: number }) => {
  // console.log(bufferedProgress)
  const theme = useTheme()
  return (
    <View
      style={{
        ...styles.progressBar,
        height,
        backgroundColor: color ?? theme['c-primary-light-400-alpha-700'],
        position: 'absolute',
        width: `${progress * 100}%`,
        left: 0,
        top: 0,
      }}
    ></View>
  )
})

const PreassBar = memo(
  ({
    onDragState,
    setDragProgress,
    onSetProgress,
  }: {
    onDragState: (drag: boolean) => void
    setDragProgress: (progress: number) => void
    onSetProgress: (progress: number) => void
  }) => {
    const { onLayout, onDragStart, onDragEnd, onDragCancel, onDrag } = useDrag(
      onSetProgress,
      onDragState,
      setDragProgress
    )
    const control = useContext(HomeControlContext)
    const revisionRef = useRef(0)
    const dragTrackRef = useRef({ id: playerState.musicInfo.id, revision: 0 })

    useEffect(() => {
      const cancelDrag = () => {
        revisionRef.current++
        onDragCancel()
      }
      global.app_event.on('musicToggled', cancelDrag)
      global.app_event.on('stop', cancelDrag)
      return () => {
        global.app_event.off('musicToggled', cancelDrag)
        global.app_event.off('stop', cancelDrag)
      }
    }, [onDragCancel])

    const panResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,

        // onMoveShouldSetPanResponder: () => true,
        onPanResponderMove: (_evt, gestureState) => {
          onDrag(gestureState.dx)
        },
        onPanResponderGrant: (evt, gestureState) => {
          if (control) control.current = true
          dragTrackRef.current = { id: playerState.musicInfo.id, revision: revisionRef.current }
          onDragStart(gestureState.dx, evt.nativeEvent.locationX)
        },
        onPanResponderRelease: () => {
          const { id, revision } = dragTrackRef.current
          if (revision !== revisionRef.current || id !== playerState.musicInfo.id) {
            onDragCancel()
            return
          }
          onDragEnd()
        },
        onPanResponderTerminate: () => {
          onDragCancel()
        },
        onPanResponderReject: () => {
          onDragCancel()
        },
      })
    ).current

    return <View onLayout={onLayout} style={styles.pressBar} {...panResponder.panHandlers} />
  }
)

const Progress = ({
  progress,
  duration,
  buffered,
  minimal = false,
  trackColor,
  bufferedColor,
  activeColor: customActiveColor,
  onDragStateChange,
}: {
  progress: number
  duration: number
  buffered: number
  minimal?: boolean
  trackColor?: string
  bufferedColor?: string
  activeColor?: string
  onDragStateChange?: (dragging: boolean) => void
}) => {
  // const { progress: bufferProgress } = usePlayTimeBuffer()
  const theme = useTheme()
  const [draging, setDraging] = useState(false)
  const [dragProgress, setDragProgress] = useState(0)
  const onDragStateChangeRef = useRef(onDragStateChange)
  onDragStateChangeRef.current = onDragStateChange

  const handleDragState = useCallback((dragging: boolean) => {
    setDraging(dragging)
    onDragStateChangeRef.current?.(dragging)
  }, [])

  useEffect(() => {
    return () => {
      onDragStateChangeRef.current?.(false)
    }
  }, [])
  // console.log(progress)
  const clampedProgress = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0))
  const clampedBuffered = Math.max(0, Math.min(1, Number.isFinite(buffered) ? buffered : 0))
  const clampedDrag = Math.max(0, Math.min(1, Number.isFinite(dragProgress) ? dragProgress : 0))
  const progressStr: `${number}%` = `${clampedProgress * 100}%`
  const barHeight = minimal ? (draging ? 5 : 3) : progressHeight

  const progressDotStyle = useMemo(() => {
    return {
      width: progressDotSize,
      position: 'absolute',
      right: -progressDotSize / 2,
      top: -(progressDotSize - progressHeightSize) / 2,
    } as const
  }, [])

  const durationRef = useRef(duration)
  useEffect(() => {
    durationRef.current = duration
  }, [duration])
  const onSetProgress = useCallback((progress: number) => {
    global.app_event.setProgress(progress * durationRef.current)
  }, [])
  const activeColor = customActiveColor ?? theme['c-primary']
  return (
    <View style={styles.progress}>
      <View style={{ height: barHeight, justifyContent: 'center' }}>
        <DefaultBar color={trackColor} height={barHeight} />
        <BufferedBar progress={clampedBuffered} color={bufferedColor} height={barHeight} />
        {draging ? (
          <>
            <View
              style={{
                ...styles.progressBar,
                height: barHeight,
                backgroundColor: activeColor,
                opacity: minimal ? 0.35 : 1,
                width: progressStr,
                position: 'absolute',
                left: 0,
                top: 0,
              }}
            />
            <View
              style={{
                ...styles.progressBar,
                height: barHeight,
                backgroundColor: activeColor,
                width: `${clampedDrag * 100}%`,
                position: 'absolute',
                left: 0,
                top: 0,
              }}
            >
              {minimal ? null : (
                <Icon
                  name="full_stop"
                  color={activeColor}
                  rawSize={progressDotSize}
                  style={progressDotStyle}
                />
              )}
            </View>
          </>
        ) : (
          <View
            style={{
              ...styles.progressBar,
              height: barHeight,
              backgroundColor: activeColor,
              width: progressStr,
              position: 'absolute',
              left: 0,
              top: 0,
            }}
          >
            {minimal ? null : (
              <Icon
                name="full_stop"
                color={activeColor}
                rawSize={progressDotSize}
                style={progressDotStyle}
              />
            )}
          </View>
        )}
      </View>
      <PreassBar
        onDragState={handleDragState}
        setDragProgress={setDragProgress}
        onSetProgress={onSetProgress}
      />
    </View>
  )
}

const progressContentPadding = 10
const progressHeight = 3.6
const progressContentHeight = progressContentPadding * 2 + progressHeight
const progressHeightSize = scaleSizeH(progressHeight)
let progressDotSize = scaleSizeW(progressContentHeight * 0.8)
const styles = createStyle({
  progress: {
    width: '100%',
    height: progressContentHeight,
    // backgroundColor: 'rgba(0,0,0,0.5)',
    paddingTop: progressContentPadding,
    paddingBottom: progressContentPadding,
    zIndex: 1,
  },
  progressBar: {
    height: progressHeight,
    borderRadius: 4,
  },
  pressBar: {
    position: 'absolute',
    // backgroundColor: 'rgba(0,0,0,0.5)',
    left: 0,
    top: 0,
    height: progressContentHeight,
    paddingTop: progressContentPadding,
    paddingBottom: progressContentPadding,
    width: '100%',
    zIndex: 6,
  },
})

export default Progress
