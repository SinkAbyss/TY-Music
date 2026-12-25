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
import PushDrawer from './PushDrawer'
import FloatingMiniPlayer from './FloatingMiniPlayer'
import { handleHomeOverlayBackPress, registerHomeOverlayHandlers } from './homeOverlayBridge'
import { FrostedGlassPauseContext } from '@/components/common/FrostedGlass'
import PlayDetailVertical, {
  type PlayDetailVerticalHandle,
} from '@/screens/PlayDetail/Vertical'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId } from '@/store/common/hook'
import { useWindowSize } from '@/utils/hooks'
import { setNavActiveId } from '@/core/common'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'
import commonState from '@/store/common/state'
import themeState from '@/store/theme/state'
import { type NAV_ID_Type } from '@/config/constant'
import {
  getDefaultNavIdForCategory,
  getDrawerCategoryForNavId,
  isHeaderBackNavId,
  type DrawerCategoryId,
} from '../tabs'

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
  const { width: winWidth, height: winHeight } = useWindowSize()
  const safeHeight = Math.max(winHeight, 1)
  const drawerWidth = Math.min(244, Math.max(206, Math.round(winWidth * 0.66)))

  const [drawerOpen, setDrawerOpen] = useState(false)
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
  const playerOpenRef = useRef(false)
  playerOpenRef.current = playerOpen
  const playerOverlayRef = useRef<PlayDetailVerticalHandle>(null)

  const overlayTranslateY = useRef(new Animated.Value(safeHeight)).current
  const winHeightRef = useRef(safeHeight)
  winHeightRef.current = safeHeight
  const navActiveIdRef = useRef(navActiveId)
  navActiveIdRef.current = navActiveId

  // 同步记录每个分类上次停留的子页面
  useEffect(() => {
    const cat = getDrawerCategoryForNavId(navActiveId)
    if (cat) {
      lastSubNavByCategory[cat] = navActiveId
    }
  }, [navActiveId])

  // 屏幕高度变更且播放页处于关闭状态时保持在底部隐藏位
  useEffect(() => {
    if (!playerOpenRef.current && !playerDragging && !playerAnimating) {
      overlayTranslateY.setValue(safeHeight)
    }
  }, [safeHeight, overlayTranslateY, playerDragging, playerAnimating])

  const animateDrawer = useCallback(
    (open: boolean) => {
      drawerOpenRef.current = open
      setDrawerOpen(open)
      Animated.spring(drawerX, {
        toValue: open ? drawerWidthRef.current : 0,
        damping: 26,
        stiffness: 260,
        mass: 0.85,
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

  const openPlayerOverlay = useCallback(
    (withQueue = false) => {
      if (drawerOpenRef.current) animateDrawer(false)
      setPlayerDragging(false)
      setPlayerOverlayDragging(false)
      setPlayerAnimating(true)
      playerOpenRef.current = true
      setPlayerOpen(true)
      if (withQueue) {
        setOpenQueueSignal(v => v + 1)
      } else {
        setOpenQueueSignal(0)
      }
      overlayTranslateY.stopAnimation()
      Animated.spring(overlayTranslateY, {
        toValue: 0,
        damping: 27,
        stiffness: 255,
        mass: 0.88,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setPlayerAnimating(false)
      })
    },
    [animateDrawer, overlayTranslateY],
  )

  const closePlayerOverlay = useCallback(
    (animated = true) => {
      playerOpenRef.current = false
      setPlayerOpen(false)
      setPlayerDragging(false)
      if (!animated) {
        setPlayerOverlayDragging(false)
        setPlayerAnimating(false)
        setOpenQueueSignal(0)
        overlayTranslateY.setValue(winHeightRef.current)
        syncHomeStatusBar()
        return
      }
      setPlayerAnimating(true)
      overlayTranslateY.stopAnimation()
      Animated.timing(overlayTranslateY, {
        toValue: winHeightRef.current,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return
        setPlayerOverlayDragging(false)
        setPlayerAnimating(false)
        setOpenQueueSignal(0)
        syncHomeStatusBar()
      })
    },
    [overlayTranslateY, syncHomeStatusBar],
  )

  const handleMiniDragStart = useCallback(() => {
    if (drawerOpenRef.current) animateDrawer(false)
    setOpenQueueSignal(0)
    setPlayerDragging(true)
    setPlayerOverlayDragging(false)
    overlayTranslateY.stopAnimation()
    overlayTranslateY.setValue(winHeightRef.current)
  }, [animateDrawer, overlayTranslateY])

  const handleMiniDragMove = useCallback(
    (dy: number) => {
      const h = winHeightRef.current
      const nextY = Math.max(0, Math.min(h, h + dy))
      overlayTranslateY.setValue(nextY)
    },
    [overlayTranslateY],
  )

  const handleMiniDragEnd = useCallback(
    (dy: number, vy: number) => {
      if (dy < -70 || vy < -0.42) {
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

  // 左缘右划拉出抽屉 & 抽屉打开时左划收回
  const touchStartXRef = useRef(999)
  const drawerPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: evt => {
          touchStartXRef.current = evt.nativeEvent.pageX
          return false
        },
        onMoveShouldSetPanResponderCapture: (evt, gs) => {
          if (evt.nativeEvent.touches.length > 1) return false
          if (playerOpenRef.current) return false
          if (isHeaderBackNavId(navActiveIdRef.current)) return false
          const absDx = Math.abs(gs.dx)
          const absDy = Math.abs(gs.dy)
          if (absDx < 10 || absDx < absDy * 1.3) return false
          if (!drawerOpenRef.current) {
            // 仅在左缘 48dp 内触发右推抽屉，避免与子标签栏等横向滚动冲突
            return gs.dx > 0 && touchStartXRef.current <= 48
          }
          return gs.dx < 0
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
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

  const overlayActive = playerOpen || playerDragging || playerAnimating
  const pauseHomeGlass =
    playerOpen && !playerDragging && !playerAnimating && !playerOverlayDragging

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.isDark ? '#11181C' : '#EFF5F7' },
      ]}
    >
      <FrostedGlassPauseContext.Provider value={pauseHomeGlass}>
        {/* 左侧分组抽屉（未展开时暂停毛玻璃采样零开销） */}
        <PushDrawer
          width={drawerWidth}
          paused={!drawerOpen || pauseHomeGlass}
          onSelectCategory={handleSelectCategory}
          onClose={() => animateDrawer(false)}
        />

        {/* 主内容舞台（打开抽屉时整块平滑右推，非黑底遮罩弹窗） */}
        <Animated.View
          style={[
            styles.stage,
            drawerOpen ? styles.stagePushed : null,
            {
              backgroundColor: theme['c-main-background'],
              transform: [{ translateX: drawerX }],
            },
          ]}
          {...drawerPanResponder.panHandlers}
        >
          <Content onToggleDrawer={handleToggleDrawer} suppressStatusBar={playerOpen} />
          {drawerOpen ? (
            <TouchableWithoutFeedback onPress={() => animateDrawer(false)}>
              <View style={styles.drawerDismissMask} />
            </TouchableWithoutFeedback>
          ) : null}
        </Animated.View>

        {/* 底部常驻悬浮实时毛玻璃 MiniPlayer 胶囊 */}
        <FloatingMiniPlayer
          onOpenPlayer={openPlayerOverlay}
          onDragStart={handleMiniDragStart}
          onDragMove={handleMiniDragMove}
          onDragEnd={handleMiniDragEnd}
        />
      </FrostedGlassPauseContext.Provider>

      {/* 顶层同层展开播放页（关闭动画结束后彻底卸载，停止后台进度/歌词/动画订阅） */}
      {overlayActive ? (
        <View style={[StyleSheet.absoluteFill, styles.playerOverlayHost]}>
          <PlayDetailVertical
            ref={playerOverlayRef}
            componentId={componentId}
            overlayMode
            overlayVisible={playerOpen}
            overlayActive={overlayActive}
            overlayFloating={playerDragging || playerAnimating}
            overlayTranslateY={overlayTranslateY}
            openQueueSignal={openQueueSignal}
            onOverlayDragStateChange={setPlayerOverlayDragging}
            onRequestCloseOverlay={closePlayerOverlay}
          />
        </View>
      ) : null}
    </View>
  )
})

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  stage: {
    flex: 1,
    zIndex: 5,
    overflow: 'hidden',
  },
  stagePushed: {
    elevation: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: -10, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
  },
  drawerDismissMask: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 30,
  },
  playerOverlayHost: {
    zIndex: 40,
  },
})
