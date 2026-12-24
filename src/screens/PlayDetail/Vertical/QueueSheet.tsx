import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import {
  Animated,
  BackHandler,
  FlatList,
  PanResponder,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { Icon } from '@/components/common/Icon'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useI18n } from '@/lang'
import { useWindowSize } from '@/utils/hooks'
import { useStatusbarHeight } from '@/store/common/hook'
import { usePlayInfo, usePlayerMusicInfo } from '@/store/player/hook'
import { getListMusicSync } from '@/utils/listManage'
import { clearListMusics, overwriteListMusics, removeListMusics } from '@/core/list'
import { playList, stop } from '@/core/player/player'
import { setPlayListId, setPlayMusicInfo, updatePlayIndex } from '@/core/player/playInfo'
import { clearPlayedList } from '@/core/player/playedList'
import { clearTempPlayeList } from '@/core/player/tempPlayList'
import { updateSetting } from '@/core/common'
import listAction from '@/store/list/action'
import playerActions from '@/store/player/action'
import playerState from '@/store/player/state'
import settingState from '@/store/setting/state'
import { LIST_IDS, MUSIC_TOGGLE_MODE } from '@/config/constant'
import { confirmDialog, createStyle, toast } from '@/utils/tools'
import { usePlayDetailPalette } from './components/CoverBackdrop'
import { usePlayMode } from './components/usePlayMode'

const ROW_HEIGHT = 60

export interface QueueSheetHandle {
  beginDragUp: () => void
  moveDragUp: (dy: number) => void
  endDragUp: (dy: number, vy: number) => void
}

interface QueueSheetProps {
  visible: boolean
  onOpen: () => void
  onClose: () => void
}

const isEditableQueueList = (listId: string | null | undefined): listId is string => {
  if (!listId) return false
  return listId !== LIST_IDS.DOWNLOAD
}

export default memo(forwardRef<QueueSheetHandle, QueueSheetProps>(({ visible, onOpen, onClose }, ref) => {
  const t = useI18n()
  const palette = usePlayDetailPalette()
  const { height: winHeight } = useWindowSize()
  const statusBarHeight = useStatusbarHeight()
  const playerInfo = usePlayInfo()
  const playerMusicInfo = usePlayerMusicInfo()
  const { iconName: playModeIcon, label: playModeLabel, cyclePlayMode } = usePlayMode()

  const [mounted, setMounted] = useState(visible)
  const [playlist, setPlaylist] = useState<LX.Player.PlayMusic[]>([])
  const translateY = useRef(new Animated.Value(winHeight)).current
  const flatListRef = useRef<FlatList<LX.Player.PlayMusic>>(null)
  const mountedRef = useRef(visible)
  mountedRef.current = mounted
  const visibleRef = useRef(visible)
  visibleRef.current = visible
  const winHeightRef = useRef(winHeight)
  winHeightRef.current = winHeight
  const openedByDragRef = useRef(false)
  const isDraggingUpRef = useRef(false)
  const animGenRef = useRef(0)
  const dragStartYRef = useRef(Math.max(winHeight, 1))

  const refreshQueue = useCallback((targetListId?: string | null) => {
    const listId = targetListId !== undefined ? targetListId : playerState.playInfo.playerListId
    if (!listId) {
      setPlaylist([])
      return
    }
    const list = getListMusicSync(listId)
    setPlaylist([...list])
  }, [])

  useImperativeHandle(ref, () => ({
    beginDragUp() {
      animGenRef.current += 1
      isDraggingUpRef.current = true
      openedByDragRef.current = false
      const maxH = Math.max(winHeightRef.current, 1)
      if (!mountedRef.current) {
        mountedRef.current = true
        setMounted(true)
        dragStartYRef.current = maxH
        translateY.setValue(maxH)
      } else {
        translateY.stopAnimation((val) => {
          dragStartYRef.current = Number.isFinite(val) ? Math.max(0, Math.min(maxH, val)) : maxH
        })
      }
      refreshQueue()
    },
    moveDragUp(dy: number) {
      if (!isDraggingUpRef.current) return
      const maxH = Math.max(winHeightRef.current, 1)
      const nextY = Math.max(0, Math.min(maxH, dragStartYRef.current + dy))
      translateY.setValue(nextY)
    },
    endDragUp(dy: number, vy: number) {
      if (!isDraggingUpRef.current) return
      isDraggingUpRef.current = false
      const gen = ++animGenRef.current
      if (dy < -60 || vy < -0.42) {
        openedByDragRef.current = true
        onOpen()
        Animated.spring(translateY, {
          toValue: 0,
          damping: 26,
          stiffness: 250,
          mass: 0.85,
          useNativeDriver: true,
        }).start()
      } else {
        Animated.timing(translateY, {
          toValue: Math.max(winHeightRef.current, 1),
          duration: 180,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished && !isDraggingUpRef.current && !visibleRef.current && gen === animGenRef.current) {
            mountedRef.current = false
            setMounted(false)
          }
        })
      }
    },
  }), [onOpen, refreshQueue, translateY])

  useEffect(() => {
    const gen = ++animGenRef.current
    if (visible) {
      if (openedByDragRef.current) {
        openedByDragRef.current = false
        return
      }
      setMounted(true)
      mountedRef.current = true
      refreshQueue()
      translateY.setValue(Math.max(winHeightRef.current, 1))
      Animated.spring(translateY, {
        toValue: 0,
        damping: 26,
        stiffness: 240,
        mass: 0.9,
        useNativeDriver: true,
      }).start()
    } else if (mountedRef.current && !isDraggingUpRef.current) {
      Animated.timing(translateY, {
        toValue: Math.max(winHeightRef.current, 1),
        duration: 210,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished && !isDraggingUpRef.current && !visibleRef.current && gen === animGenRef.current) {
          mountedRef.current = false
          setMounted(false)
        }
      })
    }
  }, [visible, translateY, refreshQueue])

  useEffect(() => {
    if (!visible) return
    refreshQueue(playerInfo.playerListId)
  }, [visible, playerInfo.playerListId, refreshQueue])

  useEffect(() => {
    if (!visible) return
    const onListChanged = () => refreshQueue()
    global.app_event.on('myListMusicUpdate', onListChanged)
    return () => {
      global.app_event.off('myListMusicUpdate', onListChanged)
    }
  }, [visible, refreshQueue])

  useEffect(() => {
    if (!visible) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose()
      return true
    })
    return () => sub.remove()
  }, [visible, onClose])

  const activeIndex = useMemo(() => {
    if (!playlist.length || !playerMusicInfo.id) return -1
    return playlist.findIndex(
      item => ('progress' in item ? item.metadata.musicInfo.id : item.id) === playerMusicInfo.id,
    )
  }, [playlist, playerMusicInfo.id])

  useEffect(() => {
    if (!visible || activeIndex < 0 || !playlist.length) return
    const timer = setTimeout(() => {
      try {
        flatListRef.current?.scrollToIndex({
          index: activeIndex,
          viewPosition: 0.25,
          animated: true,
        })
      } catch {}
    }, 120)
    return () => clearTimeout(timer)
  }, [visible, activeIndex, playlist.length])

  const headerPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_evt, gs) => gs.dy > 8 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.15,
        onMoveShouldSetPanResponder: (_evt, gs) => gs.dy > 8 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.15,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_evt, gs) => {
          if (gs.dy > 0) translateY.setValue(gs.dy)
        },
        onPanResponderRelease: (_evt, gs) => {
          if (gs.dy > 85 || gs.vy > 0.45) {
            onClose()
          } else {
            Animated.spring(translateY, {
              toValue: 0,
              damping: 24,
              stiffness: 260,
              useNativeDriver: true,
            }).start()
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateY, {
            toValue: 0,
            damping: 24,
            stiffness: 260,
            useNativeDriver: true,
          }).start()
        },
      }),
    [translateY, onClose],
  )

  const handlePlayItem = useCallback(
    (index: number) => {
      if (!playerInfo.playerListId) return
      void playList(playerInfo.playerListId, index)
    },
    [playerInfo.playerListId],
  )

  const resetQueueState = useCallback(async (listId: string) => {
    clearTempPlayeList()
    clearPlayedList()
    await stop()
    listAction.setTempListMeta({ id: '' })
    setPlayMusicInfo(null, null)
    if (listId === LIST_IDS.TEMP) {
      await clearListMusics([LIST_IDS.TEMP])
    } else {
      await overwriteListMusics(LIST_IDS.TEMP, [])
    }
    refreshQueue(null)
  }, [refreshQueue])

  const handleRemoveItem = useCallback(
    async (item: LX.Player.PlayMusic) => {
      const listId = playerState.playInfo.playerListId
      if (!isEditableQueueList(listId)) return
      const id = 'progress' in item ? item.metadata.musicInfo.id : item.id
      const currentList = getListMusicSync(listId)
      const removedIndex = currentList.findIndex(entry => entry.id === id)
      const remaining = currentList.filter(entry => entry.id !== id)
      const isRemovingCurrent =
        !playerState.playMusicInfo.isTempPlay &&
        playerState.playMusicInfo.musicInfo?.id === id
      const wasPlaying = playerState.isPlay

      if (!remaining.length) {
        await resetQueueState(listId)
        toast(t('play_detail_queue_removed'))
        return
      }

      if (listId === LIST_IDS.TEMP) {
        if (isRemovingCurrent) {
          const nextIdx = Math.min(Math.max(removedIndex, 0), remaining.length - 1)
          if (!wasPlaying) await stop()
          await removeListMusics(LIST_IDS.TEMP, [id])
          if (wasPlaying) {
            await playList(LIST_IDS.TEMP, nextIdx)
          } else {
            setPlayListId(LIST_IDS.TEMP)
            setPlayMusicInfo(LIST_IDS.TEMP, remaining[nextIdx])
          }
        } else {
          await removeListMusics(LIST_IDS.TEMP, [id])
        }
        refreshQueue(LIST_IDS.TEMP)
      } else {
        // 正在播放持久化自建/收藏歌单时，队列移除仅作用于临时播放队列，绝不修改用户原歌单。
        listAction.setTempListMeta({ id: '' })
        if (settingState.setting['player.togglePlayMethod'] === 'heartbeat') {
          updateSetting({ 'player.togglePlayMethod': MUSIC_TOGGLE_MODE.listLoop })
        }
        if (isRemovingCurrent && !wasPlaying) await stop()
        await overwriteListMusics(LIST_IDS.TEMP, remaining)
        if (isRemovingCurrent) {
          const nextIdx = Math.min(Math.max(removedIndex, 0), remaining.length - 1)
          if (wasPlaying) {
            await playList(LIST_IDS.TEMP, nextIdx)
          } else {
            setPlayListId(LIST_IDS.TEMP)
            setPlayMusicInfo(LIST_IDS.TEMP, remaining[nextIdx])
          }
        } else {
          playerActions.setPlayMusicInfo(
            LIST_IDS.TEMP,
            playerState.playMusicInfo.musicInfo,
            playerState.playMusicInfo.isTempPlay,
          )
          setPlayListId(LIST_IDS.TEMP)
          updatePlayIndex()
        }
        refreshQueue(LIST_IDS.TEMP)
      }
      toast(t('play_detail_queue_removed'))
    },
    [refreshQueue, resetQueueState, t],
  )

  const handleClearQueue = useCallback(async () => {
    const listId = playerState.playInfo.playerListId
    if (!isEditableQueueList(listId) || !playlist.length) return
    const ok = await confirmDialog({
      message: t('play_detail_queue_clear_confirm'),
      cancelButtonText: t('dialog_cancel'),
      confirmButtonText: t('confirm_button_text'),
    })
    if (!ok) return
    // 清空播放队列仅清空临时队列并停止播放器，绝不删除用户持久化歌单内容。
    await resetQueueState(listId)
  }, [playlist.length, resetQueueState, t])

  const canEditQueue = isEditableQueueList(playerInfo.playerListId)

  const getItemLayout = useCallback(
    (_data: unknown, index: number) => ({
      length: ROW_HEIGHT,
      offset: ROW_HEIGHT * index,
      index,
    }),
    [],
  )

  const renderItem = useCallback(
    ({ item, index }: { item: LX.Player.PlayMusic; index: number }) => {
      const info = 'progress' in item ? item.metadata.musicInfo : item
      const isPlaying = info.id === playerMusicInfo.id
      return (
        <View
          style={[
            styles.row,
            isPlaying ? { backgroundColor: palette.surfaceGlassStrong } : null,
          ]}
        >
          <TouchableOpacity
            style={styles.rowMain}
            activeOpacity={0.7}
            onPress={() => handlePlayItem(index)}
          >
            <Image url={info.meta?.picUrl} style={styles.rowCover} />
            <View style={styles.rowText}>
              <Text
                size={14}
                color={isPlaying ? palette.accent : palette.textPrimary}
                style={isPlaying ? styles.playingText : styles.songText}
                numberOfLines={1}
              >
                {info.name}
              </Text>
              <Text
                size={12}
                color={isPlaying ? palette.accent : palette.textSecondary}
                numberOfLines={1}
              >
                {info.singer}
                {info.meta?.albumName ? ` · ${info.meta.albumName}` : ''}
              </Text>
            </View>
          </TouchableOpacity>
          {canEditQueue ? (
            <TouchableOpacity
              style={styles.removeBtn}
              activeOpacity={0.65}
              onPress={() => {
                void handleRemoveItem(item)
              }}
            >
              <SvgIcon name="close-x" size={16} color={palette.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      )
    },
    [playerMusicInfo.id, palette, handlePlayItem, canEditQueue, handleRemoveItem],
  )

  if (!mounted) return null

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.overlay,
        {
          backgroundColor: palette.queueBg,
          paddingTop: statusBarHeight + 6,
          transform: [{ translateY }],
        },
      ]}
    >
      <View style={styles.dragArea} {...headerPanResponder.panHandlers}>
        <View style={[styles.handleBar, { backgroundColor: palette.textMuted }]} />
        <Text size={11} color={palette.textMuted} style={styles.swipeHint}>
          {t('play_detail_queue_swipe_down')}
        </Text>
        <View style={[styles.headerRow, { borderBottomColor: palette.borderGlass }]}>
          <View style={styles.titleWrap}>
            <Text size={17} color={palette.textPrimary} style={styles.titleText}>
              {t('play_detail_queue_title')}
            </Text>
            <Text size={12} color={palette.textSecondary}>
              {activeIndex >= 0 ? `${activeIndex + 1} / ${playlist.length}` : `${playlist.length}`}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => {
                void cyclePlayMode()
              }}
              style={[
                styles.modeChip,
                { backgroundColor: palette.surfaceGlass, borderColor: palette.borderGlass },
              ]}
            >
              {playModeIcon.startsWith('svg:') ? (
                <SvgIcon name={playModeIcon.slice(4)} size={14} color={palette.textPrimary} />
              ) : (
                <Icon name={playModeIcon} size={14} color={palette.textPrimary} />
              )}
              <Text size={12} color={palette.textPrimary} numberOfLines={1}>
                {playModeLabel}
              </Text>
            </TouchableOpacity>
            {canEditQueue && playlist.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  void handleClearQueue()
                }}
                style={styles.iconBtn}
              >
                <SvgIcon name="trash" size={18} color={palette.textSecondary} />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity activeOpacity={0.7} onPress={onClose} style={styles.iconBtn}>
              <SvgIcon name="chevron-down" size={20} color={palette.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <FlatList
        ref={flatListRef}
        data={playlist}
        renderItem={renderItem}
        keyExtractor={(item, idx) => `${'progress' in item ? item.id : item.id}_${idx}`}
        getItemLayout={getItemLayout}
        initialNumToRender={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text size={14} color={palette.textSecondary}>
              {t('play_detail_queue_empty')}
            </Text>
          </View>
        }
      />
    </Animated.View>
  )
}))

const styles = createStyle({
  overlay: {
    zIndex: 40,
  },
  dragArea: {
    alignItems: 'center',
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    marginBottom: 6,
  },
  swipeHint: {
    marginBottom: 8,
  },
  headerRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  titleText: {
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: 32,
  },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingLeft: 8,
    paddingRight: 4,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: '100%',
  },
  rowCover: {
    width: 42,
    height: 42,
    borderRadius: 8,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  songText: {
    fontWeight: '500',
  },
  playingText: {
    fontWeight: '700',
  },
  removeBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    paddingTop: 80,
    alignItems: 'center',
  },
})
