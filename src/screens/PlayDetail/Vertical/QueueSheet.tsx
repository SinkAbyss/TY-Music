import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FlatList,
  type NativeSyntheticEvent,
  PanResponder,
  Platform,
  requireNativeComponent,
  TouchableOpacity,
  UIManager,
  View,
  type ViewProps,
} from 'react-native'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import PlayingIcon from '@/components/common/PlayingIcon'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useI18n } from '@/lang'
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

interface PullDownProps extends ViewProps {
  enabled?: boolean
  onPullStart?: () => void
  onPullMove?: (event: NativeSyntheticEvent<{ dy: number }>) => void
  onPullEnd?: (event: NativeSyntheticEvent<{ dy: number, vy: number }>) => void
  onPullCancel?: () => void
}

const NativePullDown = Platform.OS === 'android' && UIManager.getViewManagerConfig('TYPullDownDismissView')
  ? requireNativeComponent<PullDownProps>('TYPullDownDismissView')
  : null
const ListContainer = NativePullDown ?? View

function getItemLayout(_data: unknown, index: number) {
  const length = styles.row.height + styles.row.marginBottom
  return { length, offset: styles.listContent.paddingTop + length * index, index }
}

function getInitialQueue(listId: string | null): LX.Player.PlayMusic[] {
  return [...getListMusicSync(listId)]
}

interface QueueSheetProps {
  visible: boolean
  onClose: () => void
  onDragDownStart?: () => void
  onDragDownMove?: (dy: number) => void
  onDragDownEnd?: (dy: number, vy: number) => void
}

const isEditableQueueList = (listId: string | null | undefined): listId is string => {
  if (!listId) return false
  return listId !== LIST_IDS.DOWNLOAD
}

/**
 * 同画布连续上推极简播放队列：
 * 直接绘制在共享的 CoverBackdrop 自适应流光画布第二屏上（无黑底遮罩）。
 * 移除/清空严格隔离至临时播放队列 LIST_IDS.TEMP，绝不篡改用户自建/收藏歌单。
 */
export default memo(
  ({ visible, onClose, onDragDownStart, onDragDownMove, onDragDownEnd }: QueueSheetProps) => {
    const t = useI18n()
    const palette = usePlayDetailPalette()
    const statusBarHeight = useStatusbarHeight()
    const playerInfo = usePlayInfo()
    const playerMusicInfo = usePlayerMusicInfo()
    const { iconName: playModeIcon, label: playModeLabel, cyclePlayMode } = usePlayMode()

    const [playlist, setPlaylist] = useState(() => getInitialQueue(playerInfo.playerListId))
    const queueListId = useRef(playerInfo.playerListId)
    const flatListRef = useRef<FlatList<LX.Player.PlayMusic>>(null)
    const scrollOffsetYRef = useRef(0)
    const removingRef = useRef(false)
    const dragCallbacksRef = useRef({ onClose, onDragDownStart, onDragDownMove, onDragDownEnd })
    dragCallbacksRef.current = { onClose, onDragDownStart, onDragDownMove, onDragDownEnd }

    const refreshQueue = useCallback((listId: string | null) => {
      queueListId.current = listId
      setPlaylist(getInitialQueue(listId))
    }, [])

    useEffect(() => {
      const listId = playerInfo.playerListId
      if (queueListId.current !== listId) refreshQueue(listId)
      const onListChanged = (ids: string[]) => {
        if (listId && ids.includes(listId)) refreshQueue(listId)
      }
      global.app_event.on('myListMusicUpdate', onListChanged)
      return () => {
        global.app_event.off('myListMusicUpdate', onListChanged)
      }
    }, [playerInfo.playerListId, refreshQueue])

    const activeIndex = useMemo(() => {
      if (!playlist.length || !playerMusicInfo.id) return -1
      return playlist.findIndex(
        item => ('progress' in item ? item.metadata.musicInfo.id : item.id) === playerMusicInfo.id,
      )
    }, [playlist, playerMusicInfo.id])

    const previousActiveIndex = useRef(activeIndex)
    useEffect(() => {
      const indexChanged = previousActiveIndex.current !== activeIndex
      previousActiveIndex.current = activeIndex
      // 隐藏时提前定位，展开时只响应切歌。
      if (!playlist.length || (visible && !indexChanged)) return
      try {
        if (activeIndex < 0) {
          scrollOffsetYRef.current = 0
          flatListRef.current?.scrollToOffset({ offset: 0, animated: false })
          return
        }
        flatListRef.current?.scrollToIndex({
          index: activeIndex,
          viewPosition: 0.25,
          animated: visible,
        })
      } catch {}
    }, [visible, activeIndex, playlist.length])

    const finishPull = useCallback((dy: number, vy: number) => {
      const callbacks = dragCallbacksRef.current
      if (callbacks.onDragDownEnd) callbacks.onDragDownEnd(dy, vy)
      else if (dy > 75 || vy > 0.42) callbacks.onClose()
    }, [])

    // 头部始终可下拉。Android 列表由原生容器在 ScrollView 之前判断手势。
    const [headerPanResponder, listPanResponder] = useMemo(() => {
      const createDrag = (fromList: boolean) => {
        let initialDy = 0
        return PanResponder.create({
          onMoveShouldSetPanResponderCapture: (_evt, gs) => {
            if (fromList && scrollOffsetYRef.current > 1) return false
            if (gs.dy > 8 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.15) {
              initialDy = gs.dy
              return true
            }
            return false
          },
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: () => {
            dragCallbacksRef.current.onDragDownStart?.()
            dragCallbacksRef.current.onDragDownMove?.(initialDy)
          },
          onPanResponderMove: (_evt, gs) => {
            dragCallbacksRef.current.onDragDownMove?.(initialDy + gs.dy)
          },
          onPanResponderRelease: (_evt, gs) => {
            finishPull(initialDy + gs.dy, gs.vy)
          },
          onPanResponderTerminate: () => {
            finishPull(0, 0)
          },
        })
      }
      return [createDrag(false), NativePullDown ? null : createDrag(true)] as const
    }, [finishPull])

    const listDragProps: PullDownProps = listPanResponder ? listPanResponder.panHandlers : {
      enabled: visible,
      onPullStart: onDragDownStart,
      onPullMove: ({ nativeEvent }) => onDragDownMove?.(nativeEvent.dy),
      onPullEnd: ({ nativeEvent }) => finishPull(nativeEvent.dy, nativeEvent.vy),
      onPullCancel: () => finishPull(0, 0),
    }

    const handlePlayItem = useCallback(
      (index: number) => {
        if (!playerInfo.playerListId) return
        void playList(playerInfo.playerListId, index)
      },
      [playerInfo.playerListId],
    )

    const resetQueueState = useCallback(
      async (listId: string) => {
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
      },
      [refreshQueue],
    )

    const handleRemoveItem = useCallback(
      async (item: LX.Player.PlayMusic) => {
        if (removingRef.current) return
        const listId = playerState.playInfo.playerListId
        if (!isEditableQueueList(listId)) return
        removingRef.current = true
        try {
          const id = 'progress' in item ? item.metadata.musicInfo.id : item.id
          const currentList = getListMusicSync(listId)
          const removedIndex = currentList.findIndex(entry => entry.id === id)
          if (removedIndex < 0) return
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
            clearPlayedList()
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
        } finally {
          removingRef.current = false
        }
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

    // 无缩略图极简列表 + 同色系柔和当前曲目高亮 + 右侧 — 移除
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
            {visible && isPlaying && <View style={styles.wave}><PlayingIcon color={palette.accent} /></View>}
            <TouchableOpacity
              style={styles.rowMain}
              activeOpacity={0.72}
              onPress={() => handlePlayItem(index)}
            >
              <Text
                size={14}
                color={isPlaying ? palette.accent : palette.textPrimary}
                style={isPlaying ? styles.playingText : styles.songText}
                numberOfLines={1}
              >
                {info.name}
              </Text>
              <Text size={11.5} color={palette.textSecondary} numberOfLines={1}>
                {info.singer}
                {info.meta?.albumName ? ` · ${info.meta.albumName}` : ''}
              </Text>
            </TouchableOpacity>
            {canEditQueue ? (
              <TouchableOpacity
                style={styles.removeBtn}
                activeOpacity={0.65}
                onPress={() => {
                  void handleRemoveItem(item)
                }}
              >
                <SvgIcon name="minus-line" size={18} color={palette.textMuted} />
              </TouchableOpacity>
            ) : null}
          </View>
        )
      },
      [visible, playerMusicInfo.id, palette, handlePlayItem, canEditQueue, handleRemoveItem],
    )

    const currentTrackSubtitle = [playerMusicInfo.singer, playerMusicInfo.album]
      .filter(Boolean)
      .join(' · ')

    return (
      <View style={[styles.container, { paddingTop: statusBarHeight + 8 }]}>
        {/* 顶部拖拽返回区域：轻提示 + 当前曲目小卡 + 状态标题栏 */}
        <View {...headerPanResponder.panHandlers}>
          <TouchableOpacity activeOpacity={0.7} onPress={onClose} style={styles.swipeHintBtn}>
            <Text size={11.5} color={palette.textMuted}>
              {t('play_detail_queue_swipe_hint')}
            </Text>
          </TouchableOpacity>

          <View style={[styles.currentTrackCard, { backgroundColor: palette.surfaceGlass }]}>
            <View
              style={[
                styles.miniCoverWrap,
                { backgroundColor: palette.surfaceGlass },
              ]}
            >
              <Image url={playerMusicInfo.pic} style={styles.miniCover} />
            </View>
            <View style={styles.currentTrackMeta}>
              <Text size={14.5} color={palette.textPrimary} style={styles.playingText} numberOfLines={1}>
                {playerMusicInfo.name || '天依音乐'}
              </Text>
              <Text size={11.5} color={palette.textSecondary} numberOfLines={1}>
                {currentTrackSubtitle}
              </Text>
            </View>
            {activeIndex >= 0 && (
              <TouchableOpacity
                style={[styles.locate, { backgroundColor: palette.surfaceGlassStrong }]}
                accessibilityRole="button"
                accessibilityLabel={t('local_locate_playing')}
                onPress={() => flatListRef.current?.scrollToIndex({ index: activeIndex, viewPosition: 0.25, animated: true })}
              >
                <SvgIcon name="locate-target" size={22} color={palette.accent} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.headerRow}>
            <Text size={12} color={palette.textSecondary} style={styles.countText}>
              {activeIndex >= 0 ? `${activeIndex + 1} / ${playlist.length}` : `0 / ${playlist.length}`}
            </Text>
            <Text size={13.5} color={palette.textPrimary} style={styles.headerTitle}>
              {t('play_detail_queue_title')}
            </Text>
            {canEditQueue && playlist.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  void handleClearQueue()
                }}
                style={styles.clearBtn}
              >
                <SvgIcon name="trash" size={18} color={palette.textSecondary} />
                <Text size={12} color={palette.textSecondary}>
                  {t('play_detail_queue_clear')}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.clearBtn} />
            )}
          </View>
        </View>

        <ListContainer style={{ flex: 1 }} {...listDragProps}>
          <FlatList
            ref={flatListRef}
            data={playlist}
            onScroll={NativePullDown ? undefined : ({ nativeEvent }) => { scrollOffsetYRef.current = nativeEvent.contentOffset.y }}
            scrollEventThrottle={16}
            overScrollMode="never"
            bounces={false}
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
        </ListContainer>

        {/* 底部左下播放模式胶囊 + 右下返回播放页 */}
        <View style={styles.footerRow}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              void cyclePlayMode()
            }}
            style={[styles.modeChip, { backgroundColor: palette.surfaceGlass }]}
          >
            <SvgIcon name={playModeIcon} size={19} color={palette.textPrimary} />
            <Text size={12} color={palette.textPrimary} style={styles.modeLabel} numberOfLines={1}>
              {playModeLabel}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.72} onPress={onClose} style={styles.backBtn}>
            <Text size={12.5} color={palette.textSecondary}>
              {t('play_detail_queue_back_cover')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    )
  },
)

const styles = createStyle({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 22,
  },
  swipeHintBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  wave: { marginRight: 10 },
  locate: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  currentTrackCard: {
    borderRadius: 20,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  miniCoverWrap: {
    width: 44,
    height: 44,
    borderRadius: 11,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniCover: {
    width: '100%',
    height: '100%',
    borderRadius: 11,
  },
  currentTrackMeta: {
    flex: 1,
    gap: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  countText: {
    minWidth: 56,
    fontVariant: ['tabular-nums'],
  },
  headerTitle: {
    fontWeight: '600',
  },
  clearBtn: {
    minWidth: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    minHeight: 40,
  },
  listContent: {
    paddingTop: 4,
    paddingBottom: 16,
  },
  row: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    paddingLeft: 14,
    paddingRight: 6,
    marginBottom: 4,
  },
  rowMain: {
    flex: 1,
    justifyContent: 'center',
    gap: 2,
    height: '100%',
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
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  modeLabel: {
    fontWeight: '500',
  },
  backBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
})
