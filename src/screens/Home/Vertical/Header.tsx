import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import FrostedGlass, { HeaderBackdrop } from '@/components/common/FrostedGlass'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { useHeaderState, useHomeDetail } from '../HomeInteractionContext'
import SearchTypeSelector from '@/screens/Home/Views/Search/SearchTypeSelector'
import {
  DRAWER_CATEGORIES,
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
    toolbarBottom,
  }: {
    toolbarBottom: number
    onToggleDrawer?: () => void
  }) => {
  const theme = useTheme()
  const floating = useSettingValue('theme.headerStyle') === 'floating'
  const backdrop = useSettingValue('theme.headerBackdrop')
  const navId = useNavActiveId()
  const t = useI18n()
  const statusBarHeight = useStatusbarHeight()

  const { showBack, title: pageTitle, showSearchTypes, onSearch, back } = useHeaderState(navId)
  const detail = useHomeDetail(navId)
  const activeCat = getDrawerCategoryForNavId(navId)
  const backVisible = detail || (showBack && !activeCat)
  const headerHeight = statusBarHeight + FLOATING_HEADER_BAR_HEIGHT

  const title = pageTitle || (activeCat && !isHeaderBackNavId(navId)
    ? t(CATEGORY_LABEL_KEY.get(activeCat)!)
    : t(navId as Parameters<typeof t>[0]))

  const button = (icon: string, label: string, onPress?: () => void) => {
    const glyph = <SvgIcon name={icon} rawSize={20} color={theme['c-font']} />
    return (
      <TouchableOpacity
        style={styles.circleBtn}
        activeOpacity={0.78}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        {floating ? (
          <FrostedGlass cornerRadius={20} style={[styles.circleBtn, styles.raised]}>
            {glyph}
          </FrostedGlass>
        ) : glyph}
      </TouchableOpacity>
    )
  }

  return (
    <>
      {floating && backdrop !== 'none' && <HeaderBackdrop mode={backdrop} height={Math.max(headerHeight, toolbarBottom)} />}
      <View
        nativeID="ty-header-foreground"
        pointerEvents="box-none"
        style={[
          styles.container,
          {
            paddingTop: statusBarHeight + 6,
            height: headerHeight,
          },
        ]}
      >
        <View pointerEvents="box-none" style={[styles.left, floating && !showSearchTypes && styles.side, backVisible && styles.withBack]}>
          {button('menu-hamburger', t('drawer_open_menu'), onToggleDrawer)}
          {backVisible && button('back-arrow', t('back'), back)}
        </View>
        <View pointerEvents="none" style={[styles.title, !floating && styles.classicTitle]}>
          <Text
            style={[floating && styles.center, { fontWeight: showBack ? '600' : '700' }]}
            size={showBack ? 17 : 18}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
        <View pointerEvents="box-none" style={[floating ? styles.side : styles.classicRight, styles.right]}>
          {showSearchTypes ? <SearchTypeSelector /> : onSearch
            ? button('search-glass', t('nav_search'), onSearch)
            : null}
        </View>
      </View>
    </>
  )
})

const styles = StyleSheet.create({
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
  left: { flexDirection: 'row', gap: 6 },
  withBack: { minWidth: 86 },
  side: { flex: 1, minWidth: 40 },
  classicRight: { maxWidth: '60%' },
  right: { flexDirection: 'row', justifyContent: 'flex-end', height: '100%', alignItems: 'center' },
  title: { flexShrink: 1, marginHorizontal: 8 },
  center: { textAlign: 'center', paddingHorizontal: 10, paddingVertical: 4 },
  classicTitle: { flexGrow: 1 },
  raised: { elevation: 3 },
  circleBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
