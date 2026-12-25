import { memo, useCallback } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import FrostedGlass from '@/components/common/FrostedGlass'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import StatusBar from '@/components/common/StatusBar'
import commonState from '@/store/common/state'
import { setNavActiveId } from '@/core/common'
import SearchTypeSelector from '@/screens/Home/Views/Search/SearchTypeSelector'
import {
  DRAWER_CATEGORIES,
  getBackTargetNavId,
  getDrawerCategoryForNavId,
  isHeaderBackNavId,
} from '../tabs'

export const FLOATING_HEADER_BAR_HEIGHT = 54

const CATEGORY_LABEL_KEY = new Map(
  DRAWER_CATEGORIES.map(cat => [cat.id, cat.labelKey] as const),
)

export default memo(
  ({
    onToggleDrawer,
    suppressStatusBar = false,
  }: {
    onToggleDrawer?: () => void
    suppressStatusBar?: boolean
  }) => {
  const theme = useTheme()
  const navId = useNavActiveId()
  const t = useI18n()
  const statusBarHeight = useStatusbarHeight()

  const showBack = isHeaderBackNavId(navId)
  const isSearchPage = navId === 'nav_search'
  const activeCat = getDrawerCategoryForNavId(navId)

  const title = activeCat
    ? t(CATEGORY_LABEL_KEY.get(activeCat)!)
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
      {suppressStatusBar ? null : <StatusBar />}
      <View
        pointerEvents="box-none"
        style={[
          styles.container,
          {
            paddingTop: statusBarHeight + 6,
            height: statusBarHeight + FLOATING_HEADER_BAR_HEIGHT,
          },
        ]}
      >
        <View style={styles.left} pointerEvents="box-none">
          {showBack ? (
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel={t('back')}
            >
              <FrostedGlass cornerRadius={20} style={styles.circleBtn}>
                <SvgIcon name="back-arrow" size={20} color={theme['c-font']} />
              </FrostedGlass>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              activeOpacity={0.78}
              onPress={onToggleDrawer}
              accessibilityRole="button"
              accessibilityLabel={t('drawer_open_menu')}
            >
              <FrostedGlass cornerRadius={20} style={styles.circleBtn}>
                <SvgIcon name="menu-hamburger" size={19} color={theme['c-font']} />
              </FrostedGlass>
            </TouchableOpacity>
          )}
          <Text
            style={showBack ? styles.overlayTitle : styles.tabTitle}
            size={showBack ? 17 : 18}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>

        {isSearchPage ? (
          <SearchTypeSelector />
        ) : !showBack ? (
          <TouchableOpacity
            activeOpacity={0.78}
            onPress={handleOpenSearch}
            accessibilityRole="button"
            accessibilityLabel={t('nav_search')}
          >
            <FrostedGlass cornerRadius={20} style={styles.circleBtn}>
              <SvgIcon name="search-glass" size={19} color={theme['c-font']} />
            </FrostedGlass>
          </TouchableOpacity>
        ) : null}
      </View>
    </>
  )
})

const styles = createStyle({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    zIndex: 18,
  },
  left: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  circleBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  tabTitle: {
    fontWeight: '700',
  },
  overlayTitle: {
    fontWeight: '600',
  },
})
