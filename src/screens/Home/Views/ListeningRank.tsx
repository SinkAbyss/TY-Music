import { HomeToolbar } from '@/screens/Home/HomeToolbar'
import { useFloatingHomeHeader } from '@/screens/Home/Vertical/homeOverlayBridge'
import { useCallback, useEffect, useRef, useState, type ContextType } from 'react'
import { ActivityIndicator, TouchableOpacity, View } from 'react-native'
import OnlineList, { type OnlineListType } from '@/components/OnlineList'
import { RankContext } from '@/components/OnlineList/ListItem'
import Text from '@/components/common/Text'
import { playOnlineList } from '@/core/list'
import { useI18n } from '@/lang'
import { useNavActiveId } from '@/store/common/hook'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { getListeningRank } from '@/utils/musicSdk/wy/listeningRank'
import { createStyle, toMD5 } from '@/utils/tools'

type Period = 0 | 1
type Status = 'loading' | 'ready' | 'rank_empty' | 'rank_login' | 'rank_error' | 'rank_denied'

function RankList({ cookie, period }: { cookie: string, period: Period }) {
  const floating = useFloatingHomeHeader()
  const t = useI18n()
  const theme = useTheme()
  const player = usePlayerMusicInfo()
  const ref = useRef<OnlineListType>(null)
  const pending = useRef(false)
  const mounted = useRef(false)
  const [stats, setStats] = useState<ContextType<typeof RankContext>>(null)
  const [status, setStatus] = useState<Status>('loading')
  const listId = 'wy_rank_' + period

  const load = useCallback(async () => {
    if (pending.current) return
    pending.current = true
    if (ref.current?.getList().length) ref.current.setStatus('refreshing')
    else setStatus('loading')
    try {
      const { list, stats } = await getListeningRank(cookie, period)
      if (!mounted.current) return
      ref.current?.setList(list, false, false)
      setStats(stats)
      setStatus(list.length ? 'ready' : 'rank_empty')
    } catch (error) {
      if (!mounted.current) return
      const reason = error instanceof Error ? error.message : ''
      ref.current?.setList([], false)
      setStats(null)
      setStatus(reason === 'rank_login' || reason === '登录已过期或Cookie无效'
        ? 'rank_login' : reason === 'rank_denied' ? 'rank_denied' : 'rank_error')
    } finally {
      pending.current = false
      if (mounted.current) ref.current?.setStatus('idle')
    }
  }, [cookie, period])

  useEffect(() => {
    mounted.current = true
    void load()
    return () => { mounted.current = false }
  }, [load])

  const play = (index: number) => {
    const list = ref.current?.getList()
    if (list?.[index]) void playOnlineList(listId, list, index)
  }

  const header = status === 'ready' ? (
    <TouchableOpacity style={styles.action} onPress={() => play(0)}>
      <Text color={theme['c-primary-font']}>▶  {t('play_all')} ({stats?.size})</Text>
    </TouchableOpacity>
  ) : status === 'loading' ? (
    <ActivityIndicator style={styles.action} color={theme['c-primary-font']} />
  ) : (
    <View style={styles.notice}>
      <Text color={theme['c-font-label']}>{t(status)}</Text>
      {!!cookie && <TouchableOpacity style={styles.action} onPress={load}>
        <Text color={theme['c-primary-font']}>{t('version_btn_failed')}</Text>
      </TouchableOpacity>}
    </View>
  )

  return (
    <View style={styles.page}>
      {!floating && header}
      <RankContext.Provider value={stats}>
        <OnlineList
          ref={ref}
          ListHeaderComponent={floating ? header : undefined}
          listId={listId}
          forcePlayList
          playingId={player.id}
          onPlayList={play}
          onRefresh={load}
          onLoadMore={() => {}}
          checkHomePagerIdle
        />
      </RankContext.Provider>
    </View>
  )
}

export default function ListeningRank() {
  const active = useNavActiveId()
  const cookie = useSettingValue('common.wy_cookie')
  const [period, setPeriod] = useState<Period>(1)
  const theme = useTheme()
  const t = useI18n()
  if (active !== 'nav_listening_rank') return null

  return (
    <View style={styles.page}>
      <HomeToolbar bar={
        <View style={styles.tabs}>
          {([1, 0] as const).map(value => (
            <TouchableOpacity
              key={value}
              accessibilityRole="tab"
              accessibilityState={{ selected: period === value }}
              style={[styles.tab, period === value && { borderBottomColor: theme['c-primary-font'] }]}
              onPress={() => setPeriod(value)}
            >
              <Text color={period === value ? theme['c-primary-font'] : theme['c-font-label']}>
                {t(value === 1 ? 'rank_week' : 'rank_all')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      }>
        <RankList key={toMD5(cookie || '') + period} cookie={cookie} period={period} />
      </HomeToolbar>
    </View>
  )
}

const styles = createStyle({
  page: { flex: 1 },
  tabs: { flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  action: { paddingHorizontal: 16, paddingVertical: 12 },
  notice: { alignItems: 'center', paddingTop: 36 },
})
