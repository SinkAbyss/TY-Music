import { memo, useCallback, useEffect, useState } from 'react'
import { ScrollView, TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useWySubscribedPlaylists, useWyUid } from '@/store/user/hook'
import { setNavActiveId } from '@/core/common'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'
import { getPlayHistory } from '@/utils/data'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import TyMark from '../TyMark'
import { createStyle } from '@/utils/tools'

interface HistoryStats {
  totalPlays: number
  uniqueSongs: number
  totalMinutes: number
  activeDays: number
}

const emptyStats: HistoryStats = {
  totalPlays: 0,
  uniqueSongs: 0,
  totalMinutes: 0,
  activeDays: 0,
}

const formatDuration = (minutes: number) => {
  if (minutes < 60) return `${minutes} 分钟`
  const hours = (minutes / 60).toFixed(1)
  return `${hours} 小时`
}

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const cookie = useSettingValue('common.wy_cookie')
  const uid = useWyUid()
  const playlists = useWySubscribedPlaylists()
  const [stats, setStats] = useState<HistoryStats>(emptyStats)

  const loadStats = useCallback(() => {
    void getPlayHistory()
      .then(history => {
        const songIds = new Set<string>()
        const days = new Set<string>()
        let totalSeconds = 0
        for (const item of history) {
          songIds.add(item.musicInfo.id)
          const d = new Date(item.playedAt)
          days.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`)
          totalSeconds += Math.max(0, Number(item.playTime) || 0)
        }
        setStats({
          totalPlays: history.length,
          uniqueSongs: songIds.size,
          totalMinutes: Math.round(totalSeconds / 60),
          activeDays: days.size,
        })
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    loadStats()
    global.app_event.on('playHistoryUpdated', loadStats)
    return () => {
      global.app_event.off('playHistoryUpdated', loadStats)
    }
  }, [loadStats])

  const openNeteaseSetting = useCallback(() => {
    setPendingSettingScreen('netease')
    setNavActiveId('nav_setting')
  }, [])

  const openSetting = useCallback(() => {
    setPendingSettingScreen(null)
    setNavActiveId('nav_setting')
  }, [])

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={openNeteaseSetting}
        style={[
          styles.profileCard,
          {
            backgroundColor: theme['c-primary-light-400-alpha-700'],
            borderColor: theme['c-border-background'],
          },
        ]}
      >
        <View style={[styles.avatarWrap, { backgroundColor: theme['c-content-background'] }]}>
          <TyMark size={28} />
        </View>
        <View style={styles.profileText}>
          <Text size={16} style={styles.profileTitle} numberOfLines={1}>
            {cookie ? `网易云用户${uid ? ` · ${uid}` : ''}` : '天依音乐'}
          </Text>
          <Text size={12} color={theme['c-font-label']} numberOfLines={1}>
            {cookie
              ? `已关联网易云 · ${playlists.length} 个歌单`
              : '点击关联网易云账号，同步歌单与听歌排行'}
          </Text>
        </View>
        <SvgIcon name="chevron-right" size={18} color={theme['c-font-label']} />
      </TouchableOpacity>

      <View
        style={[
          styles.statsCard,
          {
            backgroundColor: theme['c-button-background'],
            borderColor: theme['c-border-background'],
          },
        ]}
      >
        <View style={styles.statsHeader}>
          <Text size={14} style={styles.sectionTitle}>近期听歌概览</Text>
          <Text size={11} color={theme['c-font-label']}>近 30 天本机记录</Text>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text size={18} color={theme['c-primary-font']} style={styles.statNum}>
              {stats.totalPlays}
            </Text>
            <Text size={11} color={theme['c-font-label']}>播放次数</Text>
          </View>
          <View style={styles.statItem}>
            <Text size={18} color={theme['c-primary-font']} style={styles.statNum}>
              {formatDuration(stats.totalMinutes)}
            </Text>
            <Text size={11} color={theme['c-font-label']}>听歌时长</Text>
          </View>
          <View style={styles.statItem}>
            <Text size={18} color={theme['c-primary-font']} style={styles.statNum}>
              {stats.uniqueSongs}
            </Text>
            <Text size={11} color={theme['c-font-label']}>听过歌曲</Text>
          </View>
          <View style={styles.statItem}>
            <Text size={18} color={theme['c-primary-font']} style={styles.statNum}>
              {stats.activeDays}
            </Text>
            <Text size={11} color={theme['c-font-label']}>听歌天数</Text>
          </View>
        </View>
      </View>

      <View
        style={[
          styles.menuGroup,
          {
            backgroundColor: theme['c-button-background'],
            borderColor: theme['c-border-background'],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.75}
          style={[styles.menuRow, { borderBottomColor: theme['c-border-background'] }]}
          onPress={() => setNavActiveId('nav_listening_rank')}
        >
          <SvgIcon name="rank-bars" size={20} color={theme['c-primary-font']} />
          <View style={styles.menuText}>
            <Text size={15}>{t('nav_listening_rank')}</Text>
            <Text size={12} color={theme['c-font-label']}>查看最近一周与所有时间听歌排行</Text>
          </View>
          <SvgIcon name="chevron-right" size={18} color={theme['c-font-label']} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.menuRowLast}
          onPress={() => setNavActiveId('nav_play_history')}
        >
          <SvgIcon name="history-clock" size={20} color={theme['c-primary-font']} />
          <View style={styles.menuText}>
            <Text size={15}>{t('nav_play_history')}</Text>
            <Text size={12} color={theme['c-font-label']}>按日期回看最近听过的歌曲</Text>
          </View>
          <SvgIcon name="chevron-right" size={18} color={theme['c-font-label']} />
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.menuGroup,
          {
            backgroundColor: theme['c-button-background'],
            borderColor: theme['c-border-background'],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.menuRowLast}
          onPress={openSetting}
        >
          <SvgIcon name="settings-gear" size={20} color={theme['c-primary-font']} />
          <View style={styles.menuText}>
            <Text size={15}>{t('nav_setting')}</Text>
            <Text size={12} color={theme['c-font-label']}>主题外观、启动默认页、音源与备份</Text>
          </View>
          <SvgIcon name="chevron-right" size={18} color={theme['c-font-label']} />
        </TouchableOpacity>
      </View>
    </ScrollView>
  )
})

const styles = createStyle({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 14,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
  },
  avatarWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileText: {
    flex: 1,
    gap: 3,
  },
  profileTitle: {
    fontWeight: '700',
  },
  statsCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statNum: {
    fontWeight: '700',
  },
  menuGroup: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    gap: 14,
  },
  menuRowLast: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  menuText: {
    flex: 1,
    gap: 2,
  },
})
