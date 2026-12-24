import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppState, BackHandler, FlatList, Linking, PermissionsAndroid, Platform, ScrollView, TouchableOpacity, View } from 'react-native'
import RNFetchBlob from 'rn-fetch-blob'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { SvgIcon } from '@/components/common/SvgIcon'
import FileSelect, { type FileSelectType } from '@/components/common/FileSelect'
import Button from '../Setting/components/Button'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import commonState from '@/store/common/state'
import downloadState from '@/store/download/state'
import { updateSetting } from '@/core/common'
import { normalizeLocalPath, parseLocalPaths, resolvePortableLocalPath, type LocalMusicEntry } from '@/core/localMusic'
import { groupLocalEntries, type LocalGroup, type LocalViewMode } from './grouping'
// 首屏恢复磁盘缓存，媒体索引和文件差异检查在后台完成。
import { getCachedLocalMusic, refreshLocalMusicCache, restoreLocalMusicCache } from '@/core/localMusicCache'
import { overwriteListMusics, setActiveList } from '@/core/list'
import listAction from '@/store/list/action'
import { playList } from '@/core/player/player'
import { clearPlayedList } from '@/core/player/playedList'
import { LIST_IDS } from '@/config/constant'
import { createStyle, getRowInfo, toast } from '@/utils/tools'
import MusicListItem from '../Mylist/MusicList/ListItem'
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

export default memo(() => {
  const theme = useTheme()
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
  const fileSelect = useRef<FileSelectType>(null)
  const generation = useRef(0)
  // 自动触发合并到当前检查之后，防止大目录扫描被重复取消而无法完成。
  const scanning = useRef(false)
  const checkAgain = useRef(false)
  // 自动检查被拒绝权限后不反复弹窗，用户手动扫描或目录变更时可再次申请。
  const askedPermission = useRef(false)
  const requestingPermission = useRef(false)
  const permissionRequestRef = useRef<Promise<{ granted: boolean; neverAskAgain: boolean }> | null>(null)
  const [active, setActive] = useState(commonState.navActiveId === 'nav_local_music')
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
  const [playing, setPlaying] = useState(false)
  const [viewMode, setViewMode] = useState<LocalViewMode>('songs')
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null)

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
    const onNav = (id: typeof commonState.navActiveId) => setActive(id === 'nav_local_music')
    global.state_event.on('navActiveIdUpdated', onNav)
    return () => { global.state_event.off('navActiveIdUpdated', onNav) }
  }, [])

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
    () => (selectedGroupKey ? groups.find(item => item.key === selectedGroupKey) ?? null : null),
    [groups, selectedGroupKey],
  )

  useEffect(() => {
    setSelectedGroupKey(null)
  }, [viewMode])

  useEffect(() => {
    if (!active || !selectedGroup) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (commonState.componentIds.length > 1) return false
      setSelectedGroupKey(null)
      return true
    })
    return () => sub.remove()
  }, [active, selectedGroup])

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
  const playEntries = async (targetEntries: LocalMusicEntry[], index: number, listKey = 'local_music') => {
    if (playing || !targetEntries.length) return
    setPlaying(true)
    try {
      await overwriteListMusics(LIST_IDS.TEMP, targetEntries.map(entry => entry.musicInfo))
      listAction.setTempListMeta({ id: listKey })
      clearPlayedList()
      setActiveList(LIST_IDS.TEMP)
      await playList(LIST_IDS.TEMP, index)
    } catch (error) {
      toast(error instanceof Error ? error.message : '本地音乐播放失败')
    } finally {
      setPlaying(false)
    }
  }

  const displayedEntries = selectedGroup ? selectedGroup.entries : entries

  return <View style={styles.container}>
    <View style={styles.toolbar}>
      <Text size={13} color={theme['c-font-label']}>本地音乐 · {entries.length} 首</Text>
      <View style={styles.toolbarActions}>
        <Button disabled={loading} onPress={() => { void scan(true) }}>{loading ? (entries.length ? '检查更新中…' : '扫描中…') : '重新扫描'}</Button>
        <Button onPress={() => setManagePaths(!managePaths)}>{managePaths ? '收起目录' : `管理目录 (${paths.length})`}</Button>
      </View>
    </View>
    <View style={[styles.modeBar, { borderBottomColor: theme['c-border-background'] }]}>
      {viewModes.map(mode => {
        const selected = viewMode === mode.id
        return (
          <TouchableOpacity
            key={mode.id}
            activeOpacity={0.75}
            style={[
              styles.modeBtn,
              selected ? { borderBottomColor: theme['c-primary-font'], borderBottomWidth: 2 } : null,
            ]}
            onPress={() => setViewMode(mode.id)}
          >
            <Text
              size={13}
              color={selected ? theme['c-primary-font'] : theme['c-font-label']}
              style={selected ? styles.modeActiveText : undefined}
            >
              {mode.label}
            </Text>
          </TouchableOpacity>
        )
      })}
    </View>
    {managePaths && <ScrollView style={styles.paths}>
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
    {viewMode !== 'songs' && !selectedGroup ? (
      <FlatList
        data={groups}
        keyExtractor={item => item.key}
        refreshing={loading}
        onRefresh={() => { void scan(true) }}
        ListEmptyComponent={<Text style={styles.empty}>{loading ? '正在扫描本地音乐…' : '暂无本地音乐，可在管理目录中添加音乐文件夹'}</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.75}
            style={[styles.groupRow, { borderBottomColor: theme['c-border-background'] }]}
            onPress={() => setSelectedGroupKey(item.key)}
          >
            {item.pic ? (
              <Image url={item.pic} style={styles.groupCover} />
            ) : (
              <View style={[styles.groupIconWrap, { backgroundColor: theme['c-button-background'] }]}>
                <SvgIcon
                  name={viewMode === 'folders' ? 'folder' : viewMode === 'artists' ? 'artist' : 'album-disc'}
                  size={20}
                  color={theme['c-primary-font']}
                />
              </View>
            )}
            <View style={styles.groupInfo}>
              <Text size={15} numberOfLines={1}>{item.title}</Text>
              <Text size={12} color={theme['c-font-label']} numberOfLines={1}>
                {item.subtitle ? `${item.count} 首 · ${item.subtitle}` : `${item.count} 首`}
              </Text>
            </View>
            <SvgIcon name="chevron-right" size={16} color={theme['c-font-label']} />
          </TouchableOpacity>
        )}
      />
    ) : (
      <>
        {selectedGroup ? (
          <TouchableOpacity
            activeOpacity={0.75}
            style={[styles.groupHeader, { borderBottomColor: theme['c-border-background'] }]}
            onPress={() => setSelectedGroupKey(null)}
          >
            <SvgIcon name="back-arrow" size={18} color={theme['c-primary-font']} />
            <Text size={14} color={theme['c-primary-font']} style={styles.groupHeaderTitle} numberOfLines={1}>
              {selectedGroup.title} ({selectedGroup.count})
            </Text>
          </TouchableOpacity>
        ) : null}
        <FlatList data={displayedEntries} keyExtractor={entry => entry.musicInfo.id}
          refreshing={loading} onRefresh={() => { void scan(true) }}
          ListEmptyComponent={<Text style={styles.empty}>{loading ? '正在扫描本地音乐…' : '暂无本地音乐，可在管理目录中添加音乐文件夹'}</Text>}
          renderItem={({ item, index }) => <MusicListItem
            item={item.musicInfo} index={index}
            activeIndex={playMusicInfo.musicInfo?.id === item.musicInfo.id ? index : -1}
            onPress={(_musicInfo, itemIndex) => { void playEntries(displayedEntries, itemIndex, selectedGroup ? `local_music_${selectedGroup.key}` : 'local_music') }}
            selectedList={[]} rowInfo={getRowInfo('single')}
            isShowAlbumName={isShowAlbumName} isShowInterval={isShowInterval}
            showCover hideMenu showSource={false} qualityTag={getQualityTag(item, t)}
          />} />
      </>
    )}
    <FileSelect ref={fileSelect} />
  </View>
})

const styles = createStyle({
  container: { flex: 1 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  toolbarActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modeBar: { flexDirection: 'row', paddingHorizontal: 14, borderBottomWidth: 1, gap: 18 },
  modeBtn: { paddingVertical: 8, paddingHorizontal: 2 },
  modeActiveText: { fontWeight: '600' },
  hint: { paddingHorizontal: 12, paddingVertical: 6 },
  errorBox: { paddingHorizontal: 12, paddingVertical: 6, gap: 6 },
  errorActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  paths: { maxHeight: 220, paddingHorizontal: 12 },
  pathRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  pathText: { flex: 1, marginRight: 8 },
  groupRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, gap: 12 },
  groupCover: { width: 44, height: 44, borderRadius: 8 },
  groupIconWrap: { width: 44, height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  groupInfo: { flex: 1, gap: 3 },
  groupHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, gap: 6 },
  groupHeaderTitle: { flex: 1, fontWeight: '600' },
  empty: { padding: 24, textAlign: 'center' },
})
