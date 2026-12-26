import { useHeaderTopInset, useMiniPlayerInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { memo, useCallback } from 'react'
import { ScrollView, TouchableOpacity, View } from 'react-native'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { useWySubscribedPlaylists, useWyUid } from '@/store/user/hook'
import { setNavActiveId } from '@/core/common'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'
import ListeningArchive from './ListeningArchive'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import TyMark from '../TyMark'
import { createStyle } from '@/utils/tools'

export default memo(({ onReportMonth }: { onReportMonth: (month: string) => void }) => {
  const bottom = useMiniPlayerInset()
  const topInset = useHeaderTopInset()
  const theme = useTheme()
  const surface = useCardSurface()
  const t = useI18n()
  const cookie = useSettingValue('common.wy_cookie')
  const uid = useWyUid()
  const playlists = useWySubscribedPlaylists()
  const openNeteaseSetting = useCallback(() => {
    setPendingSettingScreen('netease')
    setNavActiveId('nav_setting')
  }, [])

  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: topInset + 16, paddingBottom: bottom + 16 }]}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={openNeteaseSetting}
        style={[
          styles.profileCard,
          {
            backgroundColor: surface,
            borderColor: theme['c-border-background'],
          },
        ]}
      >
        <View style={[styles.avatarWrap, { backgroundColor: theme['c-primary-background-active'] }]}>
          <TyMark size={28} />
        </View>
        <View style={styles.profileText}>
          <Text size={18} style={styles.profileTitle} numberOfLines={1}>
            {cookie ? t('mine_profile') + (uid ? ` · ${uid}` : '') : '天依音乐'}
          </Text>
          <Text size={12} color={theme['c-font-label']} numberOfLines={1}>
            {cookie
              ? t('mine_linked', { count: playlists.length })
              : t('mine_connect')}
          </Text>
        </View>
        <SvgIcon name="chevron-right" size={18} color={theme['c-font-label']} />
      </TouchableOpacity>

      <ListeningArchive onReportMonth={onReportMonth} />

      <View
        style={[
          styles.menuGroup,
          {
            backgroundColor: surface,
            borderColor: theme['c-border-background'],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.75}
          style={[styles.menuRow, { borderBottomColor: theme['c-border-background'] }]}
          onPress={() => setNavActiveId('nav_listening_rank')}
        >
          <View style={[styles.menuIcon, { backgroundColor: theme['c-primary-background-active'] }]}>
            <SvgIcon name="rank-bars" size={20} color={theme['c-primary-font']} />
          </View>
          <View style={styles.menuText}>
            <Text size={15}>{t('nav_listening_rank')}</Text>
            <Text size={12} color={theme['c-font-label']}>{t('mine_rank_hint')}</Text>
          </View>
          <SvgIcon name="chevron-right" size={18} color={theme['c-font-label']} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.menuRowLast}
          onPress={() => setNavActiveId('nav_play_history')}
        >
          <View style={[styles.menuIcon, { backgroundColor: theme['c-primary-background-active'] }]}>
            <SvgIcon name="history-clock" size={20} color={theme['c-primary-font']} />
          </View>
          <View style={styles.menuText}>
            <Text size={15}>{t('nav_play_history')}</Text>
            <Text size={12} color={theme['c-font-label']}>{t('mine_history_hint')}</Text>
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
    gap: 14,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    gap: 14,
  },
  avatarWrap: {
    width: 54,
    height: 54,
    borderRadius: 27,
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
  menuGroup: {
    borderRadius: 22,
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
  menuIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  menuText: {
    flex: 1,
    gap: 2,
  },
})
