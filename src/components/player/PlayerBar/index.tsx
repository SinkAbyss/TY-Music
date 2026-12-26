import {memo, useCallback, useMemo, useRef} from 'react'
import { PanResponder, View, TouchableOpacity } from 'react-native'
import { useHorizontalMode, useKeyboard } from '@/utils/hooks'
import { useMiniPlayerWindow } from '@/navigation/screenRuntime'
import Pic from './components/Pic'
import Title from './components/Title'
import PlayInfo from './components/PlayInfo'
import ControlBtn from './components/ControlBtn'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import FrostedGlass from '@/components/common/FrostedGlass'
import { SvgIcon } from '@/components/common/SvgIcon'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { usePlayerMusicInfo } from '@/store/player/hook'
import PlayerPlaylist, { PlayerPlaylistType } from '@/components/player/PlayerPlaylist.tsx'
import MiniProgressBar from "@/components/player/PlayerBar/components/MiniProgressBar.tsx"
import playerState from '@/store/player/state'
import { LIST_IDS } from '@/config/constant'

export default memo(({ componentId, isHome = false }: { componentId: string; isHome?: boolean }) => {
  const { keyboardShown } = useKeyboard()
  const horizontal = useHorizontalMode()
  const mini = useMiniPlayerWindow(componentId, horizontal)
  const theme = useTheme()
  const musicInfo = usePlayerMusicInfo()
  const longPressedRef = useRef(false)
  const playlistRef = useRef<PlayerPlaylistType>(null)

  const handleLongPress = useCallback(() => {
    longPressedRef.current = true
    const listId = playerState.playMusicInfo.listId
    if (!listId || listId == LIST_IDS.DOWNLOAD) return
    global.app_event.jumpListPosition()
  }, [])

  const handleNavigate = () => {
    if (longPressedRef.current) {
      longPressedRef.current = false
      return
    }
    if (!musicInfo.id) return
    const currentComponentId = commonState.componentIds[commonState.componentIds.length - 1]?.id!
    navigations.pushPlayDetailScreen(currentComponentId)
  }

  const handleShowPlaylist = () => {
    playlistRef.current?.show()
  }

  const gestureAction = useRef<'playlist' | null>(null)
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        const { dx, dy } = gestureState
        if (Math.abs(dy) > Math.abs(dx) * 1.5 && dy < -10) {
          gestureAction.current = 'playlist'
          return true
        }
        return false
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (gestureAction.current === 'playlist' && gestureState.dy < -50) {
          handleShowPlaylist()
        }
        gestureAction.current = null
      },
      onPanResponderTerminate: () => {
        gestureAction.current = null
      },
    }),
  ).current

  const playerComponent = useMemo(
    () => (
      <View style={mini.classic ? undefined : styles.outerWrap} {...panResponder.panHandlers}>
        <FrostedGlass
          cornerRadius={mini.classic ? 0 : 28}
          style={[styles.container, mini.classic && {
            height: styles.container.height + mini.safeBottom,
            paddingBottom: styles.container.paddingVertical + mini.safeBottom,
          }]}
        >
          <MiniProgressBar bottom={mini.safeBottom} />

          <TouchableOpacity style={styles.left} onPress={handleNavigate} onLongPress={handleLongPress} activeOpacity={0.8}>
            <Pic isHome={isHome} />
            <View style={styles.center}>
              <Title isHome={isHome} />
              <PlayInfo isHome={isHome} />
            </View>
          </TouchableOpacity>
          <View style={styles.right}>
            <ControlBtn />
            <TouchableOpacity style={styles.menuBtn} onPress={handleShowPlaylist}>
              <SvgIcon name="queue-list" color={theme['c-button-font']} size={20} />
            </TouchableOpacity>
          </View>
        </FrostedGlass>
      </View>
    ),
    [theme, isHome, mini, handleShowPlaylist, panResponder.panHandlers],
  )

  return (
    <>
      {keyboardShown ? null : playerComponent}
      <PlayerPlaylist ref={playlistRef} />
    </>
  )
})

const styles = createStyle({
  outerWrap: {
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 4,
  },
  container: {
    width: '100%',
    height: 58,
    paddingVertical: 5,
    paddingLeft: 10,
    paddingRight: 4,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 5,
  },
  left: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  center: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 10,
    height: '100%',
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
    paddingLeft: 5,
    paddingRight: 5,
  },
  menuBtn: {
    width: 46,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // row: {
  //   flexDirection: 'row',
  //   flexGrow: 0,
  //   flexShrink: 0,
  // },
})
