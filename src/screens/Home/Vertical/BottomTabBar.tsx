import { memo, useEffect, useRef } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId } from '@/store/common/hook'
import { useKeyboard } from '@/utils/hooks'
import { useI18n } from '@/lang'
import { setNavActiveId } from '@/core/common'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { BorderWidths } from '@/theme'
import { type NAV_ID_Type } from '@/config/constant'
import {
  PRIMARY_TABS,
  getDefaultNavIdForTab,
  getPrimaryTabForNavId,
  isOverlayNavId,
  type PrimaryTabId,
} from '../tabs'

const lastSubNavByTab: Record<PrimaryTabId, NAV_ID_Type> = {
  discover: 'nav_daily_rec',
  netease: 'nav_my_playlist',
  library: 'nav_local_music',
  mine: 'nav_mine',
}

export const switchPrimaryTab = (tabId: PrimaryTabId, activeNavId: NAV_ID_Type) => {
  const currentTab = getPrimaryTabForNavId(activeNavId)
  if (currentTab === tabId) {
    const defaultId = getDefaultNavIdForTab(tabId)
    lastSubNavByTab[tabId] = defaultId
    setNavActiveId(defaultId)
    return
  }
  const targetId = lastSubNavByTab[tabId] ?? getDefaultNavIdForTab(tabId)
  setNavActiveId(targetId)
}

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const navActiveId = useNavActiveId()
  const { keyboardShown } = useKeyboard()
  const prevTabRef = useRef<PrimaryTabId>('discover')

  const activeTab = getPrimaryTabForNavId(navActiveId)

  useEffect(() => {
    if (activeTab) {
      prevTabRef.current = activeTab
      lastSubNavByTab[activeTab] = navActiveId
    }
  }, [activeTab, navActiveId])

  if (keyboardShown || isOverlayNavId(navActiveId)) return null

  const currentTab = activeTab ?? prevTabRef.current

  return (
    <View
      style={{
        ...styles.container,
        backgroundColor: theme['c-content-background'],
        borderTopColor: theme['c-border-background'],
      }}
    >
      {PRIMARY_TABS.map(tab => {
        const selected = currentTab === tab.id
        const color = selected ? theme['c-primary-font'] : theme['c-font-label']
        const iconName = tab.icon.slice(4)
        return (
          <TouchableOpacity
            key={tab.id}
            style={styles.item}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => switchPrimaryTab(tab.id, navActiveId)}
          >
            <View
              style={[
                styles.iconWrap,
                selected ? { backgroundColor: theme['c-primary-background-hover'] } : null,
              ]}
            >
              <SvgIcon name={iconName} size={20} color={color} />
            </View>
            <Text
              size={11}
              color={color}
              style={selected ? styles.activeLabel : styles.label}
              numberOfLines={1}
            >
              {t(tab.labelKey)}
            </Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
})

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: 58,
    paddingHorizontal: 8,
    borderTopWidth: BorderWidths.normal,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: 2,
  },
  iconWrap: {
    width: 44,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '400',
  },
  activeLabel: {
    fontWeight: '600',
  },
})
