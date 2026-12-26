import { useHomeToolbar } from '@/screens/Home/HomeToolbar'
import { useMiniPlayerInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { useHomeBack } from '@/screens/Home/HomeInteractionContext'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { FlatList, ScrollView, TouchableOpacity, View } from 'react-native'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useI18n } from '@/lang'
import ListItem from '@/screens/DownloadManager/ListItem'
import { isFailedTask, matchesTaskFilter, type TaskFilter } from '@/screens/DownloadManager/taskFilters'
import { useDownloadTasks } from '@/store/download/hook'
import { removeTask, retryTasks as retryDownloadTasks } from '@/core/download'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import Button from '@/screens/Home/Views/Setting/components/Button'
import { confirmDialog, createStyle, toast } from '@/utils/tools'

const filters = ['all', 'downloading', 'pending', 'error', 'completed'] as const

export default memo(() => {
  const { toolbarProps, toolbarBackdrop, contentInset } = useHomeToolbar()
  const paddingBottom = useMiniPlayerInset()
  const t = useI18n()
  const tasks = useDownloadTasks()
  const theme = useTheme()
  const surface = useCardSurface()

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
      toast(t('dl_retry_sent', { count }))
    } catch (error) {
      toast(error instanceof Error ? error.message : t('dl_retry_failed'))
    } finally {
      setRetrying(false)
    }
  }

  const removeSelected = async () => {
    const ids = selectedTasks.map(task => task.id)
    if (
      !ids.length
      || !(await confirmDialog({
        message: t('dl_confirm_remove', { count: ids.length }),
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
          style={[styles.filterScroll, { backgroundColor: surface }]}
          contentContainerStyle={styles.filters}
        >
          {filters.map(item => (
            <TouchableOpacity
              key={item}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === item }}
              style={{
                ...styles.filter,
                backgroundColor:
                  filter === item
                    ? theme['c-primary-background-active']
                    : 'transparent',
              }}
              onPress={() => {
                setFilter(item)
                setSelected(new Set())
              }}
            >
              <Text
                size={13}
                numberOfLines={1}
                color={filter === item ? theme['c-primary-font'] : theme['c-font-label']}
              >
                {t(`dl_${item}`)} {tasks.filter(task => matchesTaskFilter(task, item)).length}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {selecting || failedTasks.length > 0 ? (
          <View style={[styles.toolbar, { backgroundColor: surface }]}>
            {selecting ? (
              <>
                <Text size={13}>{t('dl_selected', { count: selectedTasks.length })}</Text>
                <Button
                  onPress={() =>
                    setSelected(
                      selectedTasks.length === visibleTasks.length
                        ? new Set()
                        : new Set(visibleTasks.map(task => task.id)),
                    )
                  }
                >
                  {t('dl_select')}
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
                  {t('dl_retry')}
                </Button>
                <Button
                  disabled={!selectedTasks.length}
                  onPress={() => {
                    void removeSelected()
                  }}
                >
                  {t('dl_remove')}
                </Button>
              </>
            ) : (
              <Button
                disabled={retrying || !failedTasks.length}
                onPress={() => {
                  void retryTasks(failedTasks)
                }}
              >
                {retrying ? t('dl_retrying') : t('dl_retry_all', { count: failedTasks.length })}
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
          <View style={[styles.task, { backgroundColor: surface }]}>
            <ListItem
              task={item}
              onRemove={handleRemove}
              selecting={selecting}
              selected={selected.has(item.id)}
              onSelect={toggleSelection}
            />
          </View>
        )}
        ListEmptyComponent={
          <View style={[styles.emptyWrap, { backgroundColor: surface }]}>
            <SvgIcon name="download-tray" size={34} color={theme['c-primary-font']} />
            <Text size={14} color={theme['c-font-label']}>
              {t('dl_empty')}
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
  task: { overflow: 'hidden', marginHorizontal: 14, marginVertical: 4, borderRadius: 18 },
  filterScroll: {
    marginHorizontal: 14,
    marginBottom: 6,
    borderRadius: 18,
    flexGrow: 0,
    flexShrink: 0,
  },
  filters: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    gap: 4,
  },
  filter: {
    paddingHorizontal: 12,
    paddingVertical: 9,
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
    margin: 14,
    borderRadius: 20,
    gap: 12,
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
