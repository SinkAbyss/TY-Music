import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  BackHandler,
  Easing,
  PanResponder,
  StatusBar as RNStatusBar,
  StyleSheet,
  TouchableWithoutFeedback,
  View,
} from 'react-native'
import { Navigation } from 'react-native-navigation'
import Content from './Content'
import { FLOATING_HEADER_BAR_HEIGHT } from './Header'
import PushDrawer from './PushDrawer'
import MorphingPlayerSheet from './MorphingPlayerSheet'
import {
  HomeExpandProgressContext,
  handleHomeOverlayBackPress,
  registerHomeOverlayHandlers,
} from './homeOverlayBridge'
import { FrostedGlassPauseContext } from '@/components/common/FrostedGlass'
import { type PlayDetailVerticalHandle } from '@/screens/PlayDetail/Vertical'
import {
  MINI_CAPSULE_BOTTOM,
  MINI_CAPSULE_HEIGHT,
} from '@/screens/PlayDetail/coverGeometry'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useWindowSize } from '@/utils/hooks'
import { setNavActiveId } from '@/core/common'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'
import commonState from '@/store/common/state'
import settingState from '@/store/setting/state'
import themeState from '@/store/theme/state'
import { type NAV_ID_Type } from '@/config/constant'
import {
  getDefaultNavIdForCategory,
  getDrawerCategoryForNavId,
  isHeaderBackNavId,
  type DrawerCategoryId,
} from '../tabs'

const SALT_EASING = Easing.bezier(0.22, 1, 0.36, 1)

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
  const statusBarHeight = useStatusbarHeight()
  const { width: winWidth, height: winHeight } = useWindowSize()
  const safeHeight = Math.max(winHeight, 1)
  // 对齐椒盐约 48% 屏幕宽度，与主舞台无缝拼接横移
  const drawerWidth = Math.min(212, Math.max(176, Math.round(winWidth * 0.48)))

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerDragging, setDrawerDragging] = useState(false)
  const drawerOpenRef = useRef(false)
  drawerOpenRef.current = drawerOpen
  const drawerX = useRef(new Animated.Value(0)).current
  const drawerWidthRef = useRef(drawerWidth)
  drawerWidthRef.current = drawerWidth

  const [playerOpen, setPlayerOpen] = useState(false)
  const [playerDragging, setPlayerDragging] = useState(false)
  const [playerAnimating, setPlayerAnimating] = useState(false)
  const [playerOverlayDragging, setPlayerOverlayDragging] = useState(false)
  const [openQueueSignal, setOpenQueueSignal] = useState(0)
  const [activePlayPage, setActivePlayPage] = useState<number>(() =>
    settingState.setting['playDetail.lastPage'] === 1 ? 2 : 1,
  )
  const [playQueueOpen, setPlayQueueOpen] = useState(false)

  const playerOpenRef = useRef(false)
  playerOpenRef.current = playerOpen
  const playerAnimatingRef = useRef(false)
  playerAnimatingRef.current = playerAnimating
  const overlayActiveRef = useRef(false)
  overlayActiveRef.current = playerOpen || playerDragging || playerAnimating
  const playerOverlayRef = useRef<PlayDetailVerticalHandle>(null)

  const expandProgress = useRef(new Animated.Value(0)).current
  const expandProgressNumRef = useRef(0)
  const expandAnimTokenRef = useRef(0)
  const dragSessionRef = useRef(0)
  const dragStartPRef = useRef(0)
  const lastDragDyRef = useRef(0)

  const winHeightRef = useRef(safeHeight)
  winHeightRef.current = safeHeight
  const statusBarHeightRef = useRef(statusBarHeight)
  statusBarHeightRef.current = statusBarHeight
  const navActiveIdRef = useRef(navActiveId)
  navActiveIdRef.current = navActiveId

  // 冷启动首次预热 expandProgress 原生节点，确保第一次直接上划拖拽也完全走原生线程
  useEffect(() => {
    Animated.timing(expandProgress, {
      toValue: 0,
      duration: 0,
      useNativeDriver: true,
    }).start()
  }, [expandProgress])

  // 同步记录每个分类上次停留的子页面
  useEffect(() => {
    const cat = getDrawerCategoryForNavId(navActiveId)
    if (cat) {
      lastSubNavByCategory[cat] = navActiveId
    }
  }, [navActiveId])

  // 屏幕宽度变化且抽屉已打开时保持精准对齐
  useEffect(() => {
    if (drawerOpenRef.current) {
      drawerX.setValue(drawerWidth)
    }
  }, [drawerWidth, drawerX])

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

  const animateDrawer = useCallback(
    (open: boolean) => {
      drawerOpenRef.current = open
      setDrawerDragging(false)
      setDrawerOpen(open)
      drawerX.stopAnimation()
      Animated.timing(drawerX, {
        toValue: open ? drawerWidthRef.current : 0,
        duration: 260,
        easing: SALT_EASING,
        useNativeDriver: true,
      }).start()
    },
    [drawerX],
  )

  const handleToggleDrawer = useCallback(() => {
    animateDrawer(!drawerOpenRef.current)
  }, [animateDrawer])

  const handleSelectCategory = useCallback(
    (catId: DrawerCategoryId) => {
      const currentCat = getDrawerCategoryForNavId(navActiveIdRef.current)
      if (catId === 'setting') {
        setPendingSettingScreen(null)
        setNavActiveId('nav_setting')
      } else if (currentCat === catId) {
        const defaultId = getDefaultNavIdForCategory(catId)
        lastSubNavByCategory[catId] = defaultId
        setNavActiveId(defaultId)
      } else {
        const targetId = lastSubNavByCategory[catId] ?? getDefaultNavIdForCategory(catId)
        setNavActiveId(targetId)
      }
      animateDrawer(false)
    },
    [animateDrawer],
  )

  const syncHomeStatusBar = useCallback(() => {
    const isDark = themeState.theme.isDark
    Navigation.mergeOptions(componentId, {
      statusBar: {
        drawBehind: true,
        visible: true,
        style: isDark ? 'light' : 'dark',
        backgroundColor: 'transparent',
      },
    })
    RNStatusBar.setBarStyle(isDark ? 'light-content' : 'dark-content')
  }, [componentId])

  // 播放页展开期间若旋转至横屏导致竖屏宿主卸载，务必恢复首页状态栏样式
  useEffect(() => {
    return () => {
      if (playerOpenRef.current) {
        syncHomeStatusBar()
      }
    }
  }, [syncHomeStatusBar])

  const openPlayerOverlay = useCallback(
    (withQueue = false) => {
      if (drawerOpenRef.current) animateDrawer(false)
      const token = ++expandAnimTokenRef.current
      dragSessionRef.current += 1
      const wasActive = overlayActiveRef.current
      const wasAnimating = playerAnimatingRef.current
      if (!wasActive) {
        setActivePlayPage(settingState.setting['playDetail.lastPage'] === 1 ? 2 : 1)
      }
      setPlayerDragging(false)
      setPlayerOverlayDragging(false)
      playerAnimatingRef.current = true
      setPlayerAnimating(true)
      playerOpenRef.current = true
      setPlayerOpen(true)
      if (withQueue) {
        setPlayQueueOpen(true)
        setOpenQueueSignal(v => v + 1)
      } else {
        if (wasActive) {
          playerOverlayRef.current?.closeQueue()
        }
        setPlayQueueOpen(false)
        setOpenQueueSignal(0)
      }
      const fromP = Math.max(0, Math.min(1, expandProgressNumRef.current))
      const duration = wasAnimating ? 260 : Math.max(170, Math.round(330 * (1 - fromP)))
      expandProgress.stopAnimation()
      Animated.timing(expandProgress, {
        toValue: 1,
        duration,
        easing: SALT_EASING,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished || token !== expandAnimTokenRef.current) return
        expandProgressNumRef.current = 1
        playerAnimatingRef.current = false
        setPlayerAnimating(false)
      })
    },
    [animateDrawer, expandProgress],
  )

  const closePlayerOverlay = useCallback(
    (animated = true) => {
      const token = ++expandAnimTokenRef.current
      dragSessionRef.current += 1
      const wasAnimating = playerAnimatingRef.current
      playerOpenRef.current = false
      setPlayerOpen(false)
      setPlayerDragging(false)
      setPlayerOverlayDragging(false)

      const settleClosed = () => {
        expandProgressNumRef.current = 0
        playerAnimatingRef.current = false
        setPlayerOverlayDragging(false)
        setPlayerAnimating(false)
        setPlayQueueOpen(false)
        setOpenQueueSignal(0)
        syncHomeStatusBar()
      }

      const fromP = Math.max(0, Math.min(1, expandProgressNumRef.current))
      if (!animated || (!wasAnimating && fromP <= 0.005)) {
        expandProgress.stopAnimation()
        expandProgress.setValue(0)
        settleClosed()
        return
      }

      playerAnimatingRef.current = true
      setPlayerAnimating(true)

      if (wasAnimating) {
        // 中途打断展开/回弹动画时，读取原生真实实时进度再平滑收起，避免瞬移闪退
        expandProgress.stopAnimation(val => {
          if (token !== expandAnimTokenRef.current) return
          const realP = Number.isFinite(val)
            ? Math.max(0, Math.min(1, val))
            : Math.max(fromP, 0.5)
          if (realP <= 0.005) {
            expandProgress.setValue(0)
            settleClosed()
            return
          }
          expandProgressNumRef.current = realP
          Animated.timing(expandProgress, {
            toValue: 0,
            duration: Math.max(160, Math.round(300 * realP)),
            easing: SALT_EASING,
            useNativeDriver: true,
          }).start(({ finished }) => {
            if (!finished || token !== expandAnimTokenRef.current) return
            settleClosed()
          })
        })
        return
      }

      const duration = Math.max(160, Math.round(300 * fromP))
      expandProgress.stopAnimation()
      Animated.timing(expandProgress, {
        toValue: 0,
        duration,
        easing: SALT_EASING,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished || token !== expandAnimTokenRef.current) return
        settleClosed()
      })
    },
    [expandProgress, syncHomeStatusBar],
  )

  // 播放页下拉开始：由单一状态机接管并读取原生实时进度，避免中途打断导致 playerAnimating 卡死或跳变
  const handleOverlayDismissDragStart = useCallback(() => {
    expandAnimTokenRef.current += 1
    const dragSession = ++dragSessionRef.current
    dragStartPRef.current = Math.max(0, Math.min(1, expandProgressNumRef.current || 1))
    lastDragDyRef.current = 0
    playerAnimatingRef.current = false
    setPlayerAnimating(false)
    setPlayerOverlayDragging(true)
    expandProgress.stopAnimation(val => {
      if (dragSession !== dragSessionRef.current) return
      if (Number.isFinite(val)) {
        const clamped = Math.max(0, Math.min(1, val))
        dragStartPRef.current = clamped
        const travel = Math.max(1, winHeightRef.current - MINI_CAPSULE_BOTTOM - MINI_CAPSULE_HEIGHT)
        const nextP = Math.max(0, Math.min(1, clamped - Math.max(0, lastDragDyRef.current) / travel))
        expandProgressNumRef.current = nextP
        expandProgress.setValue(nextP)
      }
    })
  }, [expandProgress])

  const handleOverlayDismissDragMove = useCallback(
    (dy: number) => {
      lastDragDyRef.current = dy
      const travel = Math.max(1, winHeightRef.current - MINI_CAPSULE_BOTTOM - MINI_CAPSULE_HEIGHT)
      const nextP = Math.max(0, Math.min(1, dragStartPRef.current - Math.max(0, dy) / travel))
      expandProgressNumRef.current = nextP
      expandProgress.setValue(nextP)
    },
    [expandProgress],
  )

  // 播放页下拉取消回弹：由单一状态机收口管理 playerAnimating 与 animToken，杜绝卡死
  const handleOverlayDismissCancel = useCallback(() => {
    const token = ++expandAnimTokenRef.current
    dragSessionRef.current += 1
    setPlayerOverlayDragging(false)
    if (!playerOpenRef.current) return

    const fromP = Math.max(0, Math.min(1, expandProgressNumRef.current))
    if (fromP >= 0.995) {
      expandProgressNumRef.current = 1
      expandProgress.setValue(1)
      playerAnimatingRef.current = false
      setPlayerAnimating(false)
      return
    }
    playerAnimatingRef.current = true
    setPlayerAnimating(true)
    const duration = Math.max(140, Math.round(260 * (1 - fromP)))
    expandProgress.stopAnimation()
    Animated.timing(expandProgress, {
      toValue: 1,
      duration,
      easing: SALT_EASING,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished || token !== expandAnimTokenRef.current) return
      expandProgressNumRef.current = 1
      playerAnimatingRef.current = false
      setPlayerAnimating(false)
    })
  }, [expandProgress])

  const handleMiniDragStart = useCallback(() => {
    if (drawerOpenRef.current) animateDrawer(false)
    expandAnimTokenRef.current += 1
    const dragSession = ++dragSessionRef.current
    if (!overlayActiveRef.current) {
      setActivePlayPage(settingState.setting['playDetail.lastPage'] === 1 ? 2 : 1)
    }
    setPlayQueueOpen(false)
    setOpenQueueSignal(0)
    playerAnimatingRef.current = false
    setPlayerAnimating(false)
    setPlayerDragging(true)
    setPlayerOverlayDragging(false)
    dragStartPRef.current = Math.max(0, Math.min(1, expandProgressNumRef.current))
    lastDragDyRef.current = 0
    expandProgress.stopAnimation(val => {
      if (dragSession !== dragSessionRef.current) return
      if (Number.isFinite(val)) {
        const clamped = Math.max(0, Math.min(1, val))
        dragStartPRef.current = clamped
        const travel = Math.max(1, winHeightRef.current - MINI_CAPSULE_BOTTOM - MINI_CAPSULE_HEIGHT)
        const nextP = Math.max(0, Math.min(1, clamped - Math.min(0, lastDragDyRef.current) / travel))
        expandProgressNumRef.current = nextP
        expandProgress.setValue(nextP)
      }
    })
  }, [animateDrawer, expandProgress])

  const handleMiniDragMove = useCallback(
    (dy: number) => {
      lastDragDyRef.current = dy
      const travel = Math.max(1, winHeightRef.current - MINI_CAPSULE_BOTTOM - MINI_CAPSULE_HEIGHT)
      const nextP = Math.max(0, Math.min(1, dragStartPRef.current - Math.min(0, dy) / travel))
      expandProgressNumRef.current = nextP
      expandProgress.setValue(nextP)
    },
    [expandProgress],
  )

  const handleMiniDragEnd = useCallback(
    (dy: number, vy: number) => {
      if (dy < -70 || vy < -0.42 || expandProgressNumRef.current > 0.45) {
        openPlayerOverlay(false)
      } else {
        closePlayerOverlay(true)
      }
    },
    [openPlayerOverlay, closePlayerOverlay],
  )

  // 注册首页同层返回键与打开回调（严格顺序：播放页队列 -> 播放页收起 -> 抽屉收起）
  useEffect(() => {
    registerHomeOverlayHandlers({
      openPlayer: openPlayerOverlay,
      handleBackPress: () => {
        if (playerOpenRef.current) {
          if (playerOverlayRef.current?.handleBackPress()) {
            return true
          }
          closePlayerOverlay(true)
          return true
        }
        if (drawerOpenRef.current) {
          animateDrawer(false)
          return true
        }
        return false
      },
    })
    return () => {
      registerHomeOverlayHandlers(null)
    }
  }, [openPlayerOverlay, closePlayerOverlay, animateDrawer])

  // 浮层或抽屉打开瞬间动态注册最高优先级返回键监听（LIFO 必然优先于任意已挂载子页面）
  useEffect(() => {
    if (!playerOpen && !drawerOpen) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (commonState.componentIds.length > 1) return false
      return handleHomeOverlayBackPress()
    })
    return () => sub.remove()
  }, [playerOpen, drawerOpen])

  // 列表主体右划拉出抽屉（避开边缘返回、子标签/筛选栏、DailyRec 横划、设置滑块与 MiniPlayer）& 任意位置左划收回
  const touchStartXRef = useRef(0)
  const touchStartYRef = useRef(0)
  const drawerPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: evt => {
          touchStartXRef.current = evt.nativeEvent.pageX
          touchStartYRef.current = evt.nativeEvent.pageY
          return false
        },
        onMoveShouldSetPanResponderCapture: (evt, gs) => {
          if (evt.nativeEvent.touches.length > 1) return false
          // 播放页打开、拖拽或收起动画期间全面禁止拉出抽屉
          if (overlayActiveRef.current) return false
          const navId = navActiveIdRef.current
          if (isHeaderBackNavId(navId)) return false
          const absDx = Math.abs(gs.dx)
          const absDy = Math.abs(gs.dy)
          if (absDx < 14 || absDx < absDy * 1.45) return false
          if (!drawerOpenRef.current) {
            if (gs.dx <= 0) return false
            // 设置页含原生 SeekBar 滑块，关闭右划拉出（改由左上 ☰ 按钮打开）
            if (navId === 'nav_setting') return false
            // 避开 Android 系统左边缘返回手势热区
            if (touchStartXRef.current <= 24) return false
            // 每日推荐页含双页 PagerView，仅保留左缘安全带触发抽屉，不抢占歌单页右划回歌曲页
            if (navId === 'nav_daily_rec' && touchStartXRef.current > 72) return false
            // 避开底部 MiniPlayer 胶囊区
            const miniTop =
              winHeightRef.current - MINI_CAPSULE_BOTTOM - MINI_CAPSULE_HEIGHT - 8
            if (touchStartYRef.current >= miniTop) return false
            // 避开带横向子标签栏（以及歌单 SortTab / 下载筛选横条）的顶部区域
            const cat = getDrawerCategoryForNavId(navId)
            const hasSubTabBar = cat === 'discover' || cat === 'netease' || cat === 'library'
            const hasSecondFilterBar = navId === 'nav_songlist' || navId === 'nav_download'
            const topExcludeH = hasSecondFilterBar ? 112 : 64
            const subTabBottom = statusBarHeightRef.current + FLOATING_HEADER_BAR_HEIGHT + topExcludeH
            if (hasSubTabBar && touchStartYRef.current <= subTabBottom) return false
            return true
          }
          return gs.dx < 0
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          setDrawerDragging(true)
          drawerX.stopAnimation()
        },
        onPanResponderMove: (_evt, gs) => {
          const w = drawerWidthRef.current
          const base = drawerOpenRef.current ? w : 0
          const next = Math.max(0, Math.min(w, base + gs.dx))
          drawerX.setValue(next)
        },
        onPanResponderRelease: (_evt, gs) => {
          const w = drawerWidthRef.current
          const base = drawerOpenRef.current ? w : 0
          const finalX = base + gs.dx
          const shouldOpen =
            gs.vx > 0.35 ? true : gs.vx < -0.35 ? false : finalX > w * 0.42
          animateDrawer(shouldOpen)
        },
        onPanResponderTerminate: () => {
          animateDrawer(drawerOpenRef.current)
        },
      }),
    [animateDrawer, drawerX],
  )

  // 播放页展开、拖拽及变形动画期间暂停首页毛玻璃 CPU 抓拍，释放 UI 线程确保 120fps
  const pauseHomeGlass =
    playerOpen || playerAnimating || playerDragging || playerOverlayDragging

  return (
    <View style={[styles.root, { backgroundColor: theme['c-main-background'] }]}>
      <HomeExpandProgressContext.Provider value={expandProgress}>
        <FrostedGlassPauseContext.Provider value={pauseHomeGlass}>
          {/* 抽屉与主舞台共用同一底色与连续横向手势宿主页 */}
          <View style={styles.drawerHost} {...drawerPanResponder.panHandlers}>
            {/* 左侧分组抽屉（拖拽或打开期间保持毛玻璃活跃，与主舞台无缝同步横移） */}
            <PushDrawer
              width={drawerWidth}
              translateX={drawerTranslateX}
              paused={(!drawerOpen && !drawerDragging) || pauseHomeGlass}
              onSelectCategory={handleSelectCategory}
              onClose={() => animateDrawer(false)}
            />

            {/* 主内容舞台（打开抽屉时无缝同步右推，无生硬阴影分割） */}
            <Animated.View
              style={[
                styles.stage,
                {
                  backgroundColor: theme['c-main-background'],
                  transform: [{ translateX: drawerX }],
                },
              ]}
            >
              <Content onToggleDrawer={handleToggleDrawer} suppressStatusBar={playerOpen} />
              {drawerOpen ? (
                <TouchableWithoutFeedback onPress={() => animateDrawer(false)}>
                  <View style={styles.drawerDismissMask} />
                </TouchableWithoutFeedback>
              ) : null}
            </Animated.View>
          </View>

          {/* 一体化形态变形播放容器（底部常驻毛玻璃胶囊 <-> 全屏播放页） */}
          <MorphingPlayerSheet
            componentId={componentId}
            expandProgress={expandProgress}
            playerOpen={playerOpen}
            playerDragging={playerDragging}
            playerAnimating={playerAnimating}
            playerOverlayDragging={playerOverlayDragging}
            openQueueSignal={openQueueSignal}
            activePlayPage={activePlayPage}
            playQueueOpen={playQueueOpen}
            playerOverlayRef={playerOverlayRef}
            onOpenPlayer={openPlayerOverlay}
            onRequestCloseOverlay={closePlayerOverlay}
            onDragStart={handleMiniDragStart}
            onDragMove={handleMiniDragMove}
            onDragEnd={handleMiniDragEnd}
            onOverlayDismissDragStart={handleOverlayDismissDragStart}
            onOverlayDismissDragMove={handleOverlayDismissDragMove}
            onOverlayDismissCancel={handleOverlayDismissCancel}
            onPageIndexChange={setActivePlayPage}
            onQueueVisibleChange={setPlayQueueOpen}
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
