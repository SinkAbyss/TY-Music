import { memo, useCallback } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import { scaleSizeH } from '@/utils/pixelRatio'
import { HEADER_HEIGHT } from '@/config/constant'
import commonState from '@/store/common/state'
import { setNavActiveId } from '@/core/common'
import SearchTypeSelector from '@/screens/Home/Views/Search/SearchTypeSelector'
import {
  PRIMARY_TABS,
  getBackTargetNavId,
  getPrimaryTabForNavId,
  isOverlayNavId,
} from '../tabs'

const TAB_LABEL_KEY = new Map(PRIMARY_TABS.map(tab => [tab.id, tab.labelKey] as const))

export default memo(() => {
  const theme = useTheme()
  const navId = useNavActiveId()
  const t = useI18n()
  const statusBarHeight = useStatusbarHeight()

  const isOverlay = isOverlayNavId(navId)
  const isSearchPage = navId === 'nav_search'
  const activeTab = getPrimaryTabForNavId(navId)

  const title = activeTab
    ? t(TAB_LABEL_KEY.get(activeTab)!)
    : t(navId as Parameters<typeof t>[0])

  const handleOpenSearch = useCallback(() => {
    setNavActiveId('nav_search')
  }, [])

  const handleBack = useCallback(() => {
    const target = getBackTargetNavId(navId, commonState.lastNavActiveId)
    if (target) setNavActiveId(target)
  }, [navId])

  return (
    <>
      <StatusBar />
      <View
        style={{
          ...styles.container,
          height: scaleSizeH(HEADER_HEIGHT + 6) + statusBarHeight,
          paddingTop: statusBarHeight,
        }}
      >
        <View style={styles.left}>
          {isOverlay ? (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel={t('back')}
            >
              <SvgIcon name="back-arrow" size={22} color={theme['c-font']} />
            </TouchableOpacity>
          ) : null}
          <Text
            style={isOverlay ? styles.overlayTitle : styles.tabTitle}
            size={isOverlay ? 18 : 20}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>

        {isSearchPage ? (
          <SearchTypeSelector />
        ) : !isOverlay ? (
          <TouchableOpacity
            style={styles.searchBtn}
            onPress={handleOpenSearch}
            accessibilityRole="button"
            accessibilityLabel={t('nav_search')}
          >
            <SvgIcon name="search-glass" size={21} color={theme['c-font']} />
          </TouchableOpacity>
        ) : null}
      </View>
    </>
  )
})

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    zIndex: 10,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: '100%',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  tabTitle: {
    paddingLeft: 6,
    fontWeight: '700',
  },
  overlayTitle: {
    fontWeight: '600',
  },
  searchBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
