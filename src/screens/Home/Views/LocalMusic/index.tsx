import { useHomeToolbar } from '@/screens/Home/HomeToolbar'
import { HomeLeafContext, useHomeBack } from '@/screens/Home/HomeInteractionContext'
import { memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Animated, AppState, FlatList, Linking, PermissionsAndroid, Platform, ScrollView, TouchableOpacity, View } from 'react-native'
import RNFetchBlob from 'rn-fetch-blob'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import FrostedGlass from '@/components/common/FrostedGlass'
import { SvgIcon } from '@/components/common/SvgIcon'
import FileSelect, { type FileSelectType } from '@/components/common/FileSelect'
import Button from '../Setting/components/Button'
import { useSettingValue } from '@/store/setting/hook'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import downloadState from '@/store/download/state'
import { updateSetting } from '@/core/common'
import { normalizeLocalPath, parseLocalPaths, resolvePortableLocalPath, type LocalMusicEntry } from '@/core/localMusic'
import { matchesSong } from '@/components/songFilter'
import { useInlineSearch } from '../../InlineSearch'
import { groupLocalEntries, localFileName, type LocalGroup, type LocalViewMode } from './grouping'
// 首屏恢复磁盘缓存，媒体索引和文件差异检查在后台完成。
import { getCachedLocalMusic, refreshLocalMusicCache, restoreLocalMusicCache } from '@/core/localMusicCache'
import { overwriteListMusics, setActiveList } from '@/core/list'
import listAction from '@/store/list/action'
import { playList } from '@/core/player/player'
import { clearPlayedList } from '@/core/player/playedList'
import { LIST_IDS, MUSIC_TOGGLE_MODE } from '@/config/constant'
import { HomeExpandProgressContext, MiniPlayerContext } from '@/screens/Home/Vertical/homeOverlayBridge'
import { createStyle, getRowInfo, toast } from '@/utils/tools'
import SongMenuSheet from '@/components/SongMenuSheet'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import MetadataEditModal, { type MetadataEditType } from '@/components/MetadataEditModal'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { handleShare, handleDislikeMusic } from '../Mylist/MusicList/listAction'
import MusicListItem, { ITEM_HEIGHT } from '../Mylist/MusicList/ListItem'
import { usePlayMusicInfo } from '@/store/player/hook'
import { type BadgeType } from '@/components/common/Badge'
import { useI18n } from '@/lang'

// 复用其他歌单的行布局，音质仅根据本地格式和实际码率展示。
const getQualityTag = (entry: LocalMusicEntry, t: ReturnType<typeof useI18n>): { type: BadgeType, text: string } | undefined => {
  const ext = entry.musicInfo.meta.ext.toLowerCase()
  // 与原歌单共用 SQ/HQ 文案和 Badge 类型，普通音质不额外显示码率标签。
  if (['flac', 'alac', 'ape', 'wav', 'aiff', 'aif'].includes(ext)) return { type: 'sq', text: t('quality_lossless') }
  if (entry.bitrate >= 320) return { type: 'hq', text: t('quality_high_quality') }
}

const matchesLocalEntry = ({ musicInfo }: LocalMusicEntry, query: string) =>
  matchesSong(musicInfo, query) || localFileName(musicInfo.meta.filePath).toLowerCase().includes(query)

export default memo(() => {
  const theme = useTheme()
  const surface = useCardSurface()
  const t = useI18n()
  // 跟随播放歌曲与歌单显示设置，切歌时更新当前行高亮。
  const playMusicInfo = usePlayMusicInfo()
  const isShowAlbumName = useSettingValue('list.isShowAlbumName')
  const isShowInterval = useSettingValue('list.isShowInterval')
  const downloadPath = useSettingValue('download.path')
  const savedPaths = useSettingValue('localMusic.paths')
  const extraPaths = useMemo(() => parseLocalPaths(savedPaths), [savedPaths])
  const defaultPath = normalizeLocalPath(downloadPath || `${RNFetchBlob.fs.dirs.MusicDir}/LX-N Music`)
  const paths = useMemo(() => [...new Set([defaultPath, ...extraPaths])], [defaultPath, extraPaths])
  const addModal = useRef<MusicAddModalType>(null)
  const metadataModal = useRef<MetadataEditType>(null)
  const [selection, setSelection] = useState<{ musicInfo: LX.Music.MusicInfoLocal } | null>(null)
  const fileSelect = useRef<FileSelectType>(null)
  const generation = useRef(0)
  // 自动触发合并到当前检查之后，防止大目录扫描被重复取消而无法完成。
  const scanning = useRef(false)
  const checkAgain = useRef(false)
  // 自动检查被拒绝权限后不反复弹窗，用户手动扫描或目录变更时可再次申请。
  const askedPermission = useRef(false)
  const requestingPermission = useRef(false)
  const permissionRequestRef = useRef<Promise<{ granted: boolean; neverAskAgain: boolean }> | null>(null)
  const active = useContext(HomeLeafContext)?.active
  const [entries, setEntries] = useState<LocalMusicEntry[]>(() => getCachedLocalMusic(paths, downloadState.tasks)?.entries ?? [])
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const [permissionState, setPermissionState] = useState<'granted' | 'denied' | 'never_ask_again'>('granted')
  const permissionStateRef = useRef<'granted' | 'denied' | 'never_ask_again'>('granted')
  const updatePermissionState = useCallback((next: 'granted' | 'denied' | 'never_ask_again') => {
    permissionStateRef.current = next
    setPermissionState(next)
  }, [])
  const [managePaths, setManagePaths] = useState(false)
  const playingRef = useRef(false)
  const [viewMode, setViewMode] = useState<LocalViewMode>('songs')
  const [groupSelection, setGroupSelection] = useState<{ key: string, searchText: string | null } | null>(null)
  const songListRef = useRef<FlatList<LocalMusicEntry>>(null)
  const songListHeight = useRef(0)
  const homeExpandProgress = useContext(HomeExpandProgressContext)

  const locateAnimStyle = useMemo(() => {
    if (!homeExpandProgress) return null
    return {
      opacity: homeExpandProgress.interpolate({
        inputRange: [0, 0.16],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
      transform: [
        {
          scale: homeExpandProgress.interpolate({
            inputRange: [0, 0.16],
            outputRange: [1, 0.86],
            extrapolate: 'clamp',
          }),
        },
      ],
    }
  }, [homeExpandProgress])

  useEffect(() => {
    askedPermission.current = false
  }, [savedPaths, downloadPath])

  // 手动刷新强制读取；自动检查保持旧列表可用，仅更新有变化的结果。
  const scan = useCallback(async (force = false): Promise<void> => {
    if (scanning.current && !force) { checkAgain.current = true; return }
    scanning.current = true
    const current = ++generation.current
    const cancelled = () => current !== generation.current
    setLoading(true)
    try {
      // 恢复缓存先于权限申请和 MediaStore 查询，不让网络或原生查询阻塞展示。
      await restoreLocalMusicCache()
      if (cancelled()) return
      const cached = getCachedLocalMusic(paths, downloadState.tasks)
      setEntries(cached?.entries ?? [])
      setErrors(cached?.errors ?? [])
      let hasStoragePermission = true
      const hadPermissionDenied = permissionStateRef.current !== 'granted'
      // 系统授权目录由文件选择器负责；普通路径按 Android 版本申请读取权限。
      if (Platform.OS === 'android' && paths.some(path => !path.startsWith('content://'))) {
        const legacyPermission = PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE
        const checkPermission = async () =>
          (await PermissionsAndroid.check(legacyPermission)) ||
          (Number(Platform.Version) >= 33 && await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO))
        hasStoragePermission = await checkPermission()
        if (cancelled()) return
        if (hasStoragePermission) {
          updatePermissionState('granted')
        } else if (force || !askedPermission.current) {
          askedPermission.current = true
          if (!permissionRequestRef.current) {
            requestingPermission.current = true
            permissionRequestRef.current = (async () => {
              let neverAskAgain = false
              try {
                const result = await PermissionsAndroid.request(legacyPermission)
                neverAskAgain = result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
                if (result !== PermissionsAndroid.RESULTS.GRANTED && Number(Platform.Version) >= 33) {
                  const mediaResult = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO)
                  if (mediaResult === PermissionsAndroid.RESULTS.DENIED) neverAskAgain = false
                }
                const granted = await checkPermission()
                return { granted, neverAskAgain }
              } finally {
                requestingPermission.current = false
                permissionRequestRef.current = null
              }
            })()
          }
          const outcome = await permissionRequestRef.current
          if (cancelled()) return
          hasStoragePermission = outcome.granted
          updatePermissionState(
            hasStoragePermission ? 'granted' : (outcome.neverAskAgain ? 'never_ask_again' : 'denied')
          )
        } else {
          updatePermissionState(permissionStateRef.current === 'never_ask_again' ? 'never_ask_again' : 'denied')
        }
      } else {
        updatePermissionState('granted')
      }
      if (cancelled()) return
      const optionalPaths = !downloadPath && !extraPaths.includes(defaultPath) ? new Set([defaultPath]) : undefined
      const result = await refreshLocalMusicCache(paths, downloadState.tasks, force || (hadPermissionDenied && hasStoragePermission), cancelled, {
        optionalPaths,
        hasStoragePermission,
      })
      if (cancelled() || !result) return
      setEntries(result.entries)
      setErrors(result.errors)
    } catch (error) {
      if (!cancelled()) {
        setErrors(paths)
        toast(error instanceof Error ? error.message : '本地音乐扫描失败')
      }
    } finally {
      if (!cancelled()) {
        scanning.current = false
        setLoading(false)
        if (checkAgain.current) { checkAgain.current = false; void scan() }
      }
    }
  }, [paths, downloadPath, defaultPath, extraPaths, updatePermissionState])

  useEffect(() => {
    if (!active) return
    void scan()
    // 下载完成通知合并后检查；前台恢复与定时触发只做增量检查。
    let refreshTimer: ReturnType<typeof setTimeout> | undefined
    const onStatus = ({ id, status }: { id: string, status: LX.Download.DownloadTask['status'] }) => {
      const task = downloadState.tasks.find(item => item.id === id)
      if (status !== 'completed' || !task || task.isRemoteSynced || (task.target ?? 'local') !== 'local') return
      clearTimeout(refreshTimer)
      refreshTimer = setTimeout(() => { void scan() }, 1000)
    }
    global.app_event.on('download_status_update', onStatus)
    // 页面保持打开时也能发现其他应用对系统媒体库的变更。
    const appStateListener = AppState.addEventListener('change', state => {
      if (state === 'active' && !requestingPermission.current) void scan()
    })
    const mediaTimer = setInterval(() => {
      if (AppState.currentState === 'active') void scan()
    }, 60 * 1000)
    return () => {
      generation.current++
      scanning.current = false
      checkAgain.current = false
      clearTimeout(refreshTimer)
      clearInterval(mediaTimer)
      appStateListener.remove()
      global.app_event.off('download_status_update', onStatus)
    }
  }, [active, scan, paths])

  const addPath = () => fileSelect.current?.show({ title: '添加本地音乐扫描目录', dirOnly: true }, path => {
    if (!path) return
    const normalized = resolvePortableLocalPath(path)
    if (!normalized) return
    if (paths.includes(normalized)) { toast('此目录已在扫描列表中'); return }
    updateSetting({ 'localMusic.paths': JSON.stringify([...extraPaths, normalized]) })
  })

  const groups = useMemo<LocalGroup[]>(
    () => (viewMode === 'songs' ? [] : groupLocalEntries(entries, viewMode)),
    [entries, viewMode],
  )

  const selectedGroup = useMemo(
    () => (groupSelection ? groups.find(item => item.key === groupSelection.key) ?? null : null),
    [groups, groupSelection],
  )

  useEffect(() => {
    setGroupSelection(null)
  }, [viewMode])

  const layers = useRef<Array<'paths' | 'group'>>([])
  const inGroup = Boolean(selectedGroup)
  useLayoutEffect(() => {
    const open = layers.current.filter(layer => layer === 'paths' ? managePaths : inGroup)
    if (managePaths && !open.includes('paths')) open.push('paths')
    if (inGroup && !open.includes('group')) open.push('group')
    layers.current = open
  }, [managePaths, inGroup])

  const { query, bar, close, text, setText } = useInlineSearch(managePaths || inGroup, selectedGroup?.title)
  const leaveGroup = () => {
    setText(groupSelection?.searchText ?? null)
    setGroupSelection(null)
  }
  useHomeBack(managePaths || inGroup, () => {
    if (layers.current[layers.current.length - 1] === 'paths') setManagePaths(false)
    else leaveGroup()
  })

  const viewModes = useMemo<Array<{ id: LocalViewMode; label: string }>>(
    () => [
      { id: 'songs', label: t('local_view_songs') },
      { id: 'albums', label: t('local_view_albums') },
      { id: 'artists', label: t('local_view_artists') },
      { id: 'folders', label: t('local_view_folders') },
    ],
    [t],
  )

  // 使用临时播放列表保留本地音源类型，支持按扫描顺序或当前分组连续播放。
  const playEntries = useCallback(async (targetEntries: LocalMusicEntry[], index: number, listKey = 'local_music') => {
    if (playingRef.current || !targetEntries.length) return
    playingRef.current = true
    try {
      await overwriteListMusics(LIST_IDS.TEMP, targetEntries.map(entry => entry.musicInfo))
      listAction.setTempListMeta({ id: listKey })
      clearPlayedList()
      setActiveList(LIST_IDS.TEMP)
      await playList(LIST_IDS.TEMP, index)
    } catch (error) {
      toast(error instanceof Error ? error.message : '本地音乐播放失败')
    } finally {
      playingRef.current = false
    }
  }, [])

  const matchesEntry = useCallback((entry: LocalMusicEntry) => matchesLocalEntry(entry, query), [query])
  // 子组内修改或关闭搜索时，父列表仍使用进入子组前的筛选条件。
  const groupQuery = selectedGroup ? groupSelection?.searchText?.trim().toLowerCase() : query
  const visibleGroups = useMemo(() => {
    if (!groupQuery) return groups
    return groups.filter(group => group.title.toLowerCase().includes(groupQuery)
      || group.entries.some(entry => matchesLocalEntry(entry, groupQuery)))
  }, [groups, groupQuery])
  const displayedEntries = useMemo(() => {
    if (query && !selectedGroup && viewMode !== 'songs') {
      return visibleGroups.flatMap(group =>
        group.title.toLowerCase().includes(query) ? group.entries : group.entries.filter(matchesEntry)
      )
    }
    const songs = selectedGroup ? selectedGroup.entries : entries
    return query ? songs.filter(matchesEntry) : songs
  }, [entries, selectedGroup, query, matchesEntry, viewMode, visibleGroups])

  const currentPlayingIndex = useMemo(() => {
    const playingId = playMusicInfo.musicInfo?.id
    if (!playingId || !displayedEntries.length) return -1
    return displayedEntries.findIndex(entry => entry.musicInfo.id === playingId)
  }, [displayedEntries, playMusicInfo.musicInfo?.id])

  const playSong = (song: LX.Music.MusicInfo, index = displayedEntries.findIndex(entry => entry.musicInfo.id === song.id)) => {
    if (index >= 0) void playEntries(displayedEntries, index, selectedGroup ? `local_music_${selectedGroup.key}` : 'local_music')
  }

  const handleShufflePlay = useCallback(() => {
    if (!displayedEntries.length) return
    const randomIdx = Math.floor(Math.random() * displayedEntries.length)
    updateSetting({ 'player.togglePlayMethod': MUSIC_TOGGLE_MODE.random })
    void playEntries(
      displayedEntries,
      randomIdx,
      selectedGroup ? `local_music_${selectedGroup.key}` : 'local_music',
    )
  }, [displayedEntries, selectedGroup, playEntries])

  const { toolbarProps, toolbarBackdrop, contentInset } = useHomeToolbar()
  const mini = useContext(MiniPlayerContext)
  const showSongs = viewMode === 'songs' || inGroup
  const showLocate = showSongs && currentPlayingIndex >= 0
  const locateBottom = mini?.classic ? mini.height + 16 : styles.locateBtnWrap.bottom
  const capsuleTop = contentInset + 4
  const listPadding = {
    paddingTop: capsuleTop + styles.capsulePill.height + 16,
    paddingBottom: mini?.classic && showLocate
      ? locateBottom + styles.locateBtn.height
      : mini?.listInset ?? 96,
  }

  const handleLocatePlaying = () => {
    if (currentPlayingIndex < 0) return
    // 键盘会缩小列表视口，只在上下悬浮控件之间的剩余空间内定位。
    const freeSpace = songListHeight.current - listPadding.paddingTop - listPadding.paddingBottom - ITEM_HEIGHT
    songListRef.current?.scrollToIndex({
      index: currentPlayingIndex,
      viewOffset: listPadding.paddingTop + Math.max(0, freeSpace) * 0.3,
      animated: true,
    })
  }

  return <View style={styles.container}>
    <View {...toolbarProps}>
      {toolbarBackdrop}
      {bar}
      <View style={[styles.modeBar, { backgroundColor: surface }]}>
        {viewModes.map(mode => {
          const selected = viewMode === mode.id
          return (
            <TouchableOpacity
              key={mode.id}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[
                styles.modeBtn,
                selected && { backgroundColor: theme['c-primary-background-active'] },
              ]}
              onPress={() => setViewMode(mode.id)}
            >
              <Text
                size={13}
                numberOfLines={1}
                adjustsFontSizeToFit
                color={selected ? theme['c-primary-font'] : theme['c-font-label']}
                style={selected ? styles.modeActiveText : undefined}
              >
                {mode.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
      {managePaths && <ScrollView style={[styles.paths, { backgroundColor: surface }]}>
        {paths.map(path => <View key={path} style={styles.pathRow}>
          <Text selectable size={12} style={styles.pathText}>{path === defaultPath ? '下载目录：' : ''}{path}</Text>
          {path !== defaultPath && <Button onPress={() => updateSetting({ 'localMusic.paths': JSON.stringify(extraPaths.filter(item => item !== path)) })}>移出扫描</Button>}
        </View>)}
        <Button onPress={addPath}>添加目录</Button>
        <Text size={12} style={styles.hint}>包含子目录；移出扫描仅修改列表，不会删除文件。</Text>
      </ScrollView>}
      {!!errors.length && <View style={styles.errorBox}>
        <Text size={12} color={theme['c-600']} numberOfLines={3}>
          {errors.length} 个目录无法读取，请检查路径或存储权限：{errors.join('；')}
        </Text>
        {(permissionState !== 'granted' && errors.some(p => !p.startsWith('content://'))) ||
        errors.some(p => p.startsWith('content://')) ? (
          <View style={styles.errorActions}>
            {permissionState === 'denied' && errors.some(p => !p.startsWith('content://')) ? (
              <Button disabled={loading} onPress={() => { void scan(true) }}>授予存储权限</Button>
            ) : null}
            {permissionState === 'never_ask_again' && errors.some(p => !p.startsWith('content://')) ? (
              <Button onPress={() => { void Linking.openSettings() }}>前往系统设置开启权限</Button>
            ) : null}
            {errors.some(p => p.startsWith('content://')) ? (
              <Button onPress={() => setManagePaths(true)}>重新授权目录</Button>
            ) : null}
          </View>
        ) : null}
      </View>}
      {/* 分组返回栏位于悬浮胶囊舞台上方，避免被顶部悬浮毛玻璃胶囊遮挡 */}
      {selectedGroup ? (
        <TouchableOpacity
          activeOpacity={0.75}
          style={[styles.groupHeader, { borderBottomColor: theme['c-border-background'] }]}
          onPress={leaveGroup}
        >
          <SvgIcon name="back-arrow" size={18} color={theme['c-primary']} />
          <Text size={14} color={theme['c-primary-font']} style={styles.groupHeaderTitle} numberOfLines={1}>
            {selectedGroup.title} ({selectedGroup.count})
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
    <View style={styles.listStage}>
      {viewMode !== 'songs' && (
        <View style={{ flex: 1, display: selectedGroup ? 'none' : 'flex' }}>
          <FlatList
            data={visibleGroups}
            keyboardShouldPersistTaps="handled"
            keyExtractor={item => item.key}
            refreshing={loading}
            onRefresh={() => { void scan(true) }}
            contentContainerStyle={listPadding}
            progressViewOffset={listPadding.paddingTop}
            ListEmptyComponent={<Text style={styles.empty}>{query ? t('search_no_matches') : loading ? '正在扫描本地音乐…' : '暂无本地音乐，可在管理目录中添加音乐文件夹'}</Text>}
            renderItem={({ item }) => (
              <TouchableOpacity
                activeOpacity={0.75}
                style={[styles.groupRow, { backgroundColor: surface }]}
                onPress={() => {
                  if (query && !item.entries.some(matchesEntry)) close()
                  setGroupSelection({ key: item.key, searchText: text })
                }}
              >
                {item.pic ? (
                  <Image url={item.pic} style={styles.groupCover} />
                ) : (
                  <View style={[styles.groupIconWrap, { backgroundColor: theme['c-primary-background-active'] }]}>
                    <SvgIcon
                      name={viewMode === 'folders' ? 'folder' : viewMode === 'artists' ? 'artist' : 'album-disc'}
                      size={20}
                      color={theme['c-primary']}
                    />
                  </View>
                )}
                <View style={styles.groupInfo}>
                  <Text size={15} style={styles.modeActiveText} numberOfLines={1}>{item.title}</Text>
                  <Text size={12} color={theme['c-font-label']} numberOfLines={1}>
                    {t('track_total', { count: item.count })}{item.subtitle ? ` · ${item.subtitle}` : ''}
                  </Text>
                </View>
                <SvgIcon name="chevron-right" size={16} color={theme['c-font-label']} />
              </TouchableOpacity>
            )}
          />
        </View>
      )}
      {showSongs && (
        <FlatList
          ref={songListRef}
          data={displayedEntries}
          keyboardShouldPersistTaps="handled"
          keyExtractor={entry => entry.musicInfo.id}
          refreshing={loading}
          onRefresh={() => { void scan(true) }}
          contentContainerStyle={listPadding}
          progressViewOffset={listPadding.paddingTop}
          onLayout={event => { songListHeight.current = event.nativeEvent.layout.height }}
          getItemLayout={(_, index) => ({
            index, length: ITEM_HEIGHT, offset: listPadding.paddingTop + index * ITEM_HEIGHT,
          })}
          ListEmptyComponent={<Text style={styles.empty}>{query ? t('search_no_matches') : loading ? '正在扫描本地音乐…' : '暂无本地音乐，可在管理目录中添加音乐文件夹'}</Text>}
          renderItem={({ item, index }) => <MusicListItem
            item={item.musicInfo} index={index}
            activeIndex={playMusicInfo.musicInfo?.id === item.musicInfo.id ? index : -1}
            onPress={playSong}
            onShowMenu={() => setSelection({ musicInfo: item.musicInfo })}
            selectedList={[]} rowInfo={getRowInfo('single')}
            isShowAlbumName={isShowAlbumName} isShowInterval={isShowInterval}
            showCover showSource={false} qualityTag={getQualityTag(item, t)}
          />}
        />
      )}

      {/* 列表顶部悬浮实时毛玻璃操作胶囊：滚动列表从胶囊下方虚化穿过 */}
      <View pointerEvents="box-none" style={[styles.floatingCapsuleBar, { top: capsuleTop }]}>
        <TouchableOpacity
          activeOpacity={0.78}
          disabled={!displayedEntries.length}
          onPress={handleShufflePlay}
          accessibilityRole="button"
          accessibilityLabel={t('local_shuffle_play')}
        >
          <FrostedGlass cornerRadius={18} style={styles.capsulePill}>
            <SvgIcon name="shuffle" size={17} color={theme['c-primary']} />
            <Text size={12.5} style={styles.capsuleText}>
              {t('track_total', { count: displayedEntries.length })}
            </Text>
          </FrostedGlass>
        </TouchableOpacity>

        <FrostedGlass cornerRadius={18} style={styles.capsuleGroup}>
          <TouchableOpacity
            activeOpacity={0.75}
            disabled={loading}
            onPress={() => { void scan(true) }}
            accessibilityRole="button"
            accessibilityLabel={loading ? '扫描中' : '重新扫描'}
            style={styles.capsuleIconBtn}
          >
            <SvgIcon
              name="refresh-cw"
              size={15}
              color={loading ? theme['c-primary'] : theme['c-font']}
            />
          </TouchableOpacity>
          <View style={[styles.capsuleDivider, { backgroundColor: theme['c-border-background'] }]} />
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setManagePaths(!managePaths)}
            accessibilityRole="button"
            accessibilityLabel={managePaths ? '收起目录' : `管理目录 (${paths.length})`}
            style={styles.capsuleIconBtn}
          >
            <SvgIcon
              name="folder"
              size={15}
              color={managePaths ? theme['c-primary'] : theme['c-font']}
            />
          </TouchableOpacity>
        </FrostedGlass>
      </View>

      {/* 右下定位当前播放悬浮毛玻璃圆钮（随播放页展开柔和淡出） */}
      {showLocate ? (
        <Animated.View style={[styles.locateBtnWrap, { bottom: locateBottom }, locateAnimStyle]}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleLocatePlaying}
            accessibilityRole="button"
            accessibilityLabel={t('local_locate_playing')}
          >
            <FrostedGlass cornerRadius={20} style={styles.locateBtn}>
              <SvgIcon name="locate-target" size={18} color={theme['c-font']} />
            </FrostedGlass>
          </TouchableOpacity>
        </Animated.View>
      ) : null}
    </View>
    <FileSelect ref={fileSelect} />
    {selection && (
      <SongMenuSheet selection={selection} actions={{
        onPlay: ({ musicInfo }) => playSong(musicInfo),
        onPlayLater: ({ musicInfo }) => addTempPlayList([{ listId: null, musicInfo, isTop: true }]),
        onAdd: ({ musicInfo }) => addModal.current?.show({ musicInfo, listId: '', isMove: false }),
        onEditMetadata: ({ musicInfo }) => metadataModal.current?.show(musicInfo.meta.filePath),
        onCopyName: ({ musicInfo }) => handleShare(musicInfo),
        onDislikeMusic: ({ musicInfo }) => { void handleDislikeMusic(musicInfo) },
      }} />
    )}
    <MusicAddModal ref={addModal} />
    <MetadataEditModal ref={metadataModal} onUpdate={() => { void scan(true) }} />
  </View>
})

const styles = createStyle({
  container: { flex: 1 },
  listStage: { flex: 1, position: 'relative' },
  floatingCapsuleBar: {
    position: 'absolute',
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  capsulePill: {
    height: 36,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    elevation: 3,
  },
  capsuleGroup: {
    height: 36,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    elevation: 3,
  },
  capsuleIconBtn: {
    width: 36,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsuleDivider: {
    width: 1,
    height: 14,
    opacity: 0.6,
  },
  capsuleText: { fontWeight: '600' },
  locateBtnWrap: {
    position: 'absolute',
    right: 16,
    bottom: 88,
    zIndex: 12,
  },
  locateBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  modeBar: {
    flexDirection: 'row', marginHorizontal: 14, marginBottom: 4,
    borderRadius: 17, padding: 4, gap: 3,
  },
  modeBtn: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 13 },
  modeActiveText: { fontWeight: '600' },
  hint: { paddingHorizontal: 12, paddingVertical: 6 },
  errorBox: { paddingHorizontal: 12, paddingVertical: 6, gap: 6 },
  errorActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  paths: { maxHeight: 220, marginHorizontal: 14, borderRadius: 16, paddingHorizontal: 12 },
  pathRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  pathText: { flex: 1, marginRight: 8 },
  groupRow: {
    flexDirection: 'row', alignItems: 'center', marginHorizontal: 14, marginVertical: 4,
    padding: 11, borderRadius: 18, gap: 12,
  },
  groupCover: { width: 50, height: 50, borderRadius: 14 },
  groupIconWrap: { width: 50, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  groupInfo: { flex: 1, gap: 3 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, gap: 6 },
  groupHeaderTitle: { flex: 1, fontWeight: '600' },
  empty: { padding: 24, textAlign: 'center' },
})
