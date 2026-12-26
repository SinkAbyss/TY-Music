import { useHomeToolbar } from '@/screens/Home/HomeToolbar'
import { useMiniPlayerInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { useHomeBack } from '@/screens/Home/HomeInteractionContext'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { FlatList, ScrollView, TouchableOpacity, View } from 'react-native'
import ListItem from '@/screens/DownloadManager/ListItem'
import { isFailedTask, matchesTaskFilter, type TaskFilter } from '@/screens/DownloadManager/taskFilters'
import { useDownloadTasks } from '@/store/download/hook'
import { removeTask, retryTasks as retryDownloadTasks } from '@/core/download'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import Button from '@/screens/Home/Views/Setting/components/Button'
import { confirmDialog, createStyle, toast } from '@/utils/tools'

const filters: Array<{ id: TaskFilter; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'downloading', label: '下载中' },
  { id: 'pending', label: '待处理' },
  { id: 'error', label: '失败' },
  { id: 'completed', label: '已完成' },
]

export default memo(() => {
  const { toolbarProps, toolbarBackdrop, contentInset } = useHomeToolbar()
  const paddingBottom = useMiniPlayerInset()
  const tasks = useDownloadTasks()
  const theme = useTheme()

  const [filter, setFilter] = useState<TaskFilter>('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [retrying, setRetrying] = useState(false)

  const selecting = selected.size > 0
  const visibleTasks = useMemo(
    () => tasks.filter(task => matchesTaskFilter(task, filter)),
    [tasks, filter],
  )
  const selectedTasks = visibleTasks.filter(task => selected.has(task.id))
  const failedTasks = tasks.filter(task => !task.isRemoteSynced && isFailedTask(task))

  useEffect(() => {
    setSelected(previous => {
      const visibleIds = new Set(visibleTasks.map(task => task.id))
      const next = new Set([...previous].filter(id => visibleIds.has(id)))
      return next.size === previous.size ? previous : next
    })
  }, [visibleTasks])

  useHomeBack(selecting, () => setSelected(new Set()))

  const toggleSelection = useCallback((id: string) => {
    setSelected(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const retryTasks = async (items: LX.Download.DownloadTask[]) => {
    if (retrying) return
    const retryable = items.filter(
      task => !task.isRemoteSynced && (isFailedTask(task) || task.status === 'paused'),
    )
    setRetrying(true)
    setSelected(new Set())
    try {
      const count = await retryDownloadTasks(retryable.map(task => task.id))
      toast(`已提交 ${count} 个任务重试`)
    } catch (error) {
      toast(error instanceof Error ? error.message : '批量重试失败')
    } finally {
      setRetrying(false)
    }
  }

  const removeSelected = async () => {
    const ids = selectedTasks.map(task => task.id)
    if (
      !ids.length
      || !(await confirmDialog({
        message: `移除所选 ${ids.length} 个任务？未完成的临时文件会清理，已完成的音乐文件保留。`,
      }))
    ) {
      return
    }
    ids.forEach(removeTask)
    setSelected(new Set())
  }

  const handleRemove = useCallback((id: string) => {
    removeTask(id)
  }, [])

  return (
    <View style={styles.container}>
      <View {...toolbarProps}>
        {toolbarBackdrop}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filterScroll}
          contentContainerStyle={styles.filters}
        >
          {filters.map(item => (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === item.id }}
              style={{
                ...styles.filter,
                backgroundColor:
                  filter === item.id
                    ? theme['c-primary-background-active']
                    : theme['c-button-background'],
              }}
              onPress={() => {
                setFilter(item.id)
                setSelected(new Set())
              }}
            >
              <Text
                size={12}
                numberOfLines={1}
                color={filter === item.id ? theme['c-primary-font'] : theme['c-button-font']}
              >
                {item.label} {tasks.filter(task => matchesTaskFilter(task, item.id)).length}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {selecting || failedTasks.length > 0 ? (
          <View style={styles.toolbar}>
            {selecting ? (
              <>
                <Text size={13}>已选 {selectedTasks.length}</Text>
                <Button
                  onPress={() =>
                    setSelected(
                      selectedTasks.length === visibleTasks.length
                        ? new Set()
                        : new Set(visibleTasks.map(task => task.id)),
                    )
                  }
                >
                  全选/取消
                </Button>
                <Button
                  disabled={
                    retrying
                    || !selectedTasks.some(
                      task => !task.isRemoteSynced && (isFailedTask(task) || task.status === 'paused'),
                    )
                  }
                  onPress={() => {
                    void retryTasks(selectedTasks)
                  }}
                >
                  重试/继续
                </Button>
                <Button
                  disabled={!selectedTasks.length}
                  onPress={() => {
                    void removeSelected()
                  }}
                >
                  移除任务
                </Button>
              </>
            ) : (
              <Button
                disabled={retrying || !failedTasks.length}
                onPress={() => {
                  void retryTasks(failedTasks)
                }}
              >
                {retrying ? '正在提交重试…' : `一键重试失败 (${failedTasks.length})`}
              </Button>
            )}
          </View>
        ) : null}
      </View>

      <FlatList
        contentContainerStyle={{ paddingTop: contentInset, paddingBottom }}
        data={visibleTasks}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <ListItem
            task={item}
            onRemove={handleRemove}
            selecting={selecting}
            selected={selected.has(item.id)}
            onSelect={toggleSelection}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text size={14} color={theme['c-font-label']}>
              暂无下载任务
            </Text>
          </View>
        }
      />
    </View>
  )
})

const styles = createStyle({
  container: {
    flex: 1,
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filters: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 8,
  },
  filter: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  emptyWrap: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
