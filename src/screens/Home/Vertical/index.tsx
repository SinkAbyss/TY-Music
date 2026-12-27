import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  Animated,
  PanResponder,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
} from 'react-native'
import { isModalVisible } from '@/components/common/Modal'
import Content from './Content'
import { HomeControlContext, useHomeDetail } from '../HomeInteractionContext'
import PushDrawer from './PushDrawer'
import MorphingPlayerSheet from './MorphingPlayerSheet'
import {
  HomeExpandProgressContext,
  MiniPlayerContext,
  notifyOverlayChange,
  registerHomeOverlayHandlers,
} from './homeOverlayBridge'
import { FrostedGlassPauseContext } from '@/components/common/FrostedGlass'
import { useMiniPlayerWindow, useScreenActive } from '@/navigation/screenRuntime'
import { createPresentation, PAGE_COVER, PAGE_LYRIC } from '@/screens/PlayDetail/presentation'
import { createPlayerOverlay, derivePlayerView } from './playerOverlay'
import { createDrawerMotion, deriveDrawerView } from './drawerMotion'
import { canStartDrawerGesture } from '../homeGesture'
import { useTheme } from '@/store/theme/hook'
import { useBgPic, useNavActiveId } from '@/store/common/hook'
import { useWindowSize } from '@/utils/hooks'
import { setNavActiveId } from '@/core/common'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'
import commonState from '@/store/common/state'
import settingState from '@/store/setting/state'
import { type NAV_ID_Type } from '@/config/constant'
import {
  getDefaultNavIdForCategory,
  getDrawerCategoryForNavId,
  type DrawerCategoryId,
} from '../tabs'

const lastPlayerPage = () => settingState.setting['playDetail.lastPage'] === 1 ? PAGE_LYRIC : PAGE_COVER

function motionDriver(value: Animated.Value) {
  return {
    stopAnimation: (read?: (v: number) => void) => value.stopAnimation(read),
    setValue: (v: number) => value.setValue(v),
    animate(toValue: number, _duration: number, done: (finished: boolean) => void, velocity?: number) {
      Animated.spring(value, {
        toValue,
        velocity: velocity ?? 0,
        stiffness: 265,
        damping: 32.6,
        mass: 1,
        overshootClamping: true,
        restDisplacementThreshold: 0.002,
        restSpeedThreshold: 0.002,
        useNativeDriver: true,
      }).start(({ finished }) => done(finished))
    },
  }
}

const lastSubNavByCategory: Record<DrawerCategoryId, NAV_ID_Type> = {
  discover: 'nav_daily_rec',
  netease: 'nav_my_playlist',
  library: 'nav_local_music',
  mine: 'nav_mine',
  setting: 'nav_setting',
}

export default memo(({ componentId }: { componentId: string }) => {
  const theme = useTheme()
  const navActiveId = useNavActiveId()
  const detailOpen = useHomeDetail(navActiveId)
  const controlTouched = useRef(false)
  const hasPageBg = Boolean(useBgPic() || theme['bg-image'])
  const { width: winWidth, height: winHeight } = useWindowSize()
  const mini = useMiniPlayerWindow(componentId)
  // 切换系统栏布局并不一定触发 Dimensions 事件，以 MorphClip 所在容器的实际高度为准。
  const [height, setHeight] = useState(winHeight)
  // 对齐椒盐约 48% 屏幕宽度，与主舞台无缝拼接横移
  const drawerWidth = Math.min(212, Math.max(176, Math.round(winWidth * 0.48)))

  const miniPlayerTop = height - mini.bottom - mini.height
  const layout = useRef({ miniPlayerTop, detailOpen })
  layout.current = { miniPlayerTop, detailOpen }
  const [, redraw] = useReducer(n => n + 1, 0)
  const [drawerX] = useState(() => new Animated.Value(0))
  const [expandProgress] = useState(() => new Animated.Value(0))
  const [presentation] = useState(() => createPresentation(lastPlayerPage()))
  const [drawer] = useState(() => createDrawerMotion(drawerWidth, {
    stopAnimation: read => drawerX.stopAnimation(read),
    setValue: value => drawerX.setValue(value),
    animate(toValue, done, velocity) {
      Animated.spring(drawerX, {
        toValue,
        velocity: velocity ?? 0,
        stiffness: 295,
        damping: 34.4,
        mass: 1,
        overshootClamping: true,
        restDisplacementThreshold: 0.5,
        restSpeedThreshold: 0.5,
        useNativeDriver: true,
      }).start(({ finished }) => done(finished))
    },
  }, redraw))
  const [player] = useState(() => createPlayerOverlay(
    motionDriver(expandProgress),
    () => layout.current.miniPlayerTop,
    () => {
      redraw()
      notifyOverlayChange()
    },
  ))

  useLayoutEffect(() => {
    const progressListener = expandProgress.addListener(({ value }) => player.observe(value))
    const drawerListener = drawerX.addListener(({ value }) => drawer.observe(value))
    Animated.timing(expandProgress, { toValue: 0, duration: 0, useNativeDriver: true }).start()
    return () => {
      expandProgress.removeListener(progressListener)
      drawerX.removeListener(drawerListener)
      player.dispose()
      drawer.dispose()
    }
  }, [drawer, drawerX, player, expandProgress])

  // 同步记录每个分类上次停留的子页面
  useEffect(() => {
    const cat = getDrawerCategoryForNavId(navActiveId)
    if (cat) {
      lastSubNavByCategory[cat] = navActiveId
    }
  }, [navActiveId])

  useLayoutEffect(() => {
    drawer.resize(drawerWidth)
  }, [drawer, drawerWidth])

  // 抽屉与主舞台共享同一横向连续轨道：抽屉 (-drawerWidth -> 0)，主舞台 (0 -> +drawerWidth)
  const drawerTranslateX = useMemo(
    () =>
      drawerX.interpolate({
        inputRange: [0, drawerWidth],
        outputRange: [-drawerWidth, 0],
        extrapolate: 'clamp',
      }),
    [drawerX, drawerWidth],
  )

  const handleToggleDrawer = useCallback(() => {
    if (player.phase !== 'closed') return
    if (drawer.phase === 'closed') drawer.open()
    else drawer.close()
  }, [drawer, player])

  const handleSelectCategory = useCallback(
    (catId: DrawerCategoryId) => {
      if (drawer.phase !== 'open') return
      const currentCat = getDrawerCategoryForNavId(commonState.navActiveId)
      setPendingSettingScreen(null)
      if (catId === 'setting') {
        setNavActiveId('nav_setting')
      } else if (currentCat === catId) {
        const defaultId = getDefaultNavIdForCategory(catId)
        lastSubNavByCategory[catId] = defaultId
        setNavActiveId(defaultId)
      } else {
        const targetId = lastSubNavByCategory[catId] ?? getDefaultNavIdForCategory(catId)
        setNavActiveId(targetId)
      }
      drawer.close()
    },
    [drawer],
  )

  const preparePlayer = useCallback((withQueue: boolean) => {
    drawer.close()
    if (player.phase === 'closed') presentation.reset(lastPlayerPage(), withQueue)
    else presentation.setQueue(withQueue)
  }, [drawer, player, presentation])

  const openPlayer = useCallback((withQueue = false) => {
    preparePlayer(withQueue)
    player.open()
  }, [player, preparePlayer])

  useLayoutEffect(() => {
    registerHomeOverlayHandlers({ player, drawer, presentation, openPlayer })
    return () => registerHomeOverlayHandlers(null)
  }, [player, drawer, presentation, openPlayer])

  const drawerPanResponder = useMemo(() => {
    let x = 0
    let y = 0
    let session: number | null = null
    const terminate = () => {
      if (session !== null) drawer.terminateDrag(session)
      session = null
    }
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: evt => {
        if (isModalVisible()) return false
        controlTouched.current = false
        x = evt.nativeEvent.pageX
        y = evt.nativeEvent.pageY
        return false
      },
      onMoveShouldSetPanResponderCapture: evt => {
        if (isModalVisible()) return false
        return canStartDrawerGesture({
          ...layout.current, x, y,
          dx: evt.nativeEvent.pageX - x,
          dy: evt.nativeEvent.pageY - y,
          controlTouched: controlTouched.current,
          touches: evt.nativeEvent.touches.length,
          navId: commonState.navActiveId,
          playerPhase: player.phase,
          drawerPhase: drawer.phase,
        })
      },
      onPanResponderTerminationRequest: evt => evt.nativeEvent.touches.length > 1,
      // Grant 会重置 gs.dx，始终以按下时的屏幕坐标为原点。
      onPanResponderGrant: evt => {
        if (evt.nativeEvent.touches.length !== 1) return
        session = drawer.startDrag()
        if (session !== null) drawer.moveDrag(session, evt.nativeEvent.pageX - x)
      },
      onPanResponderStart: evt => {
        if (evt.nativeEvent.touches.length > 1) terminate()
      },
      onPanResponderMove: evt => {
        if (evt.nativeEvent.touches.length !== 1) {
          terminate()
          return
        }
        if (session !== null) drawer.moveDrag(session, evt.nativeEvent.pageX - x)
      },
      onPanResponderRelease: (evt, gs) => {
        if (session !== null) drawer.releaseDrag(session, evt.nativeEvent.pageX - x, gs.vx)
        session = null
      },
      onPanResponderTerminate: terminate,
      onPanResponderReject: terminate,
    })
  }, [drawer, player])

  const screenActive = useScreenActive(componentId)
  const pauseHomeGlass = !screenActive || derivePlayerView(player.phase).pauseHomeGlass
  const { mountMask, menuEnabled, pauseDrawerGlass } = deriveDrawerView(drawer.phase, pauseHomeGlass)

  return (
    <View
      onLayout={event => setHeight(event.nativeEvent.layout.height)}
      style={[
        styles.root,
        { backgroundColor: hasPageBg ? 'transparent' : theme['c-main-background'] },
      ]}
    >
      <HomeExpandProgressContext.Provider value={expandProgress}>
        <FrostedGlassPauseContext.Provider value={pauseHomeGlass}>
          {/* 抽屉与主舞台共用同一底色与连续横向手势宿主页 */}
          <View style={styles.drawerHost} {...drawerPanResponder.panHandlers}>
            {/* 左侧分组抽屉（拖拽或打开期间保持毛玻璃活跃，与主舞台无缝同步横移） */}
            <PushDrawer
              width={drawerWidth}
              translateX={drawerTranslateX}
              enabled={menuEnabled}
              paused={pauseDrawerGlass}
              transparentBg={hasPageBg}
              onSelectCategory={handleSelectCategory}
              onClose={drawer.close}
            />

            {/* 主内容舞台（有自定义/动态背景时透出 PageContent 背景图，否则与抽屉无缝同底色） */}
            <Animated.View
              style={[
                styles.stage,
                {
                  backgroundColor: hasPageBg ? 'transparent' : theme['c-main-background'],
                  transform: [{ translateX: drawerX }],
                },
              ]}
            >
              <MiniPlayerContext.Provider value={mini}>
                <HomeControlContext.Provider value={controlTouched}>
                  <Content onToggleDrawer={handleToggleDrawer} />
                </HomeControlContext.Provider>
              </MiniPlayerContext.Provider>
              {mountMask ? (
                <TouchableWithoutFeedback onPress={() => {
                  if (deriveDrawerView(drawer.phase, pauseHomeGlass).dismissible) drawer.close()
                }}>
                  <View style={styles.drawerDismissMask} />
                </TouchableWithoutFeedback>
              ) : null}
            </Animated.View>
          </View>

          {/* 一体化形态变形播放容器（迷你播放条 <-> 全屏播放页） */}
          <MorphingPlayerSheet
            componentId={componentId}
            mini={mini}
            height={height}
            expandProgress={expandProgress}
            player={player}
            phase={player.phase}
            presentation={presentation}
            onOpenPlayer={openPlayer}
            onPreparePlayer={preparePlayer}
          />
        </FrostedGlassPauseContext.Provider>
      </HomeExpandProgressContext.Provider>
    </View>
  )
})

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  drawerHost: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  stage: {
    flex: 1,
    zIndex: 5,
    overflow: 'hidden',
  },
  drawerDismissMask: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 30,
  },
})
