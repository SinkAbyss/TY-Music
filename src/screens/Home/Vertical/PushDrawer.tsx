import { memo, useCallback } from 'react'
import { StyleSheet, Animated, ScrollView, TouchableOpacity, View } from 'react-native'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { setNavActiveId } from '@/core/common'
import { ThemeMode } from '../Views/Setting/settings/Theme/Segments'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'
import FrostedGlass from '@/components/common/FrostedGlass'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import {
  DRAWER_CATEGORIES,
  getDrawerCategoryForNavId,
  type DrawerCategoryId,
} from '../tabs'

interface PushDrawerProps {
  width: number
  translateX: Animated.AnimatedInterpolation<number> | Animated.Value
  enabled: boolean
  paused?: boolean
  transparentBg?: boolean
  onSelectCategory: (id: DrawerCategoryId) => void
  onClose: () => void
}

const mainCategories = DRAWER_CATEGORIES.filter(item => item.group === 'main')
const secondaryCategories = DRAWER_CATEGORIES.filter(item => item.group === 'secondary')

/**
 * 椒盐式拼接横移分组抽屉：
 * 与主舞台共用同一底色与横向轨道，打开时从左侧 (-width -> 0) 与主舞台 (0 -> +width) 同步滑入，无生硬阴影分割线。
 */
export default memo(
  ({
    width,
    translateX,
    enabled,
    paused = false,
    transparentBg = false,
    onSelectCategory,
    onClose,
  }: PushDrawerProps) => {
    const theme = useTheme()
    const t = useI18n()
    const navActiveId = useNavActiveId()
    const statusBarHeight = useStatusbarHeight()
    const wyCookie = useSettingValue('common.wy_cookie')

    const activeCategory = getDrawerCategoryForNavId(navActiveId)

    const handleOpenAccount = useCallback(() => {
      setPendingSettingScreen('netease')
      setNavActiveId('nav_setting')
      onClose()
    }, [onClose])

    const backgroundColor = useCardSurface()
    const card = [styles.card, { backgroundColor, borderColor: theme['c-border-background'] }]
    const activeBg = theme['c-primary-background-active']

    const renderCategoryItem = (cat: (typeof DRAWER_CATEGORIES)[number]) => {
      const active = activeCategory === cat.id
      return (
        <TouchableOpacity
          key={cat.id}
          activeOpacity={0.72}
          accessibilityRole="tab"
          accessibilityState={{ selected: active }}
          onPress={() => onSelectCategory(cat.id)}
          style={[styles.item, active ? { backgroundColor: activeBg } : null]}
        >
          <View style={styles.itemIcon}>
            <SvgIcon
              name={cat.icon}
              rawSize={25}
              color={active ? theme['c-primary'] : theme.isMonochrome ? theme['c-font-label'] : cat.accentColor}
            />
          </View>
          <Text
            size={17}
            color={active ? theme['c-primary-font'] : theme['c-font']}
            style={[styles.label, active ? styles.activeText : styles.normalText]}
          >
            {t(cat.labelKey)}
          </Text>
        </TouchableOpacity>
      )
    }

    return (
      <Animated.View
        pointerEvents={enabled ? 'auto' : 'none'}
        style={[
          styles.container,
          {
            width,
            paddingTop: statusBarHeight + 12,
            backgroundColor: transparentBg ? 'transparent' : theme['c-main-background'],
            transform: [{ translateX }],
          },
        ]}
      >
        {/* 顶部账号圆钮 + 极简明暗切换胶囊 */}
        <View style={styles.topRow}>
          <TouchableOpacity
            activeOpacity={0.78}
            accessibilityRole="button"
            accessibilityLabel={t('drawer_account_entry')}
            onPress={handleOpenAccount}
          >
            <FrostedGlass cornerRadius={23} paused={paused} style={styles.circleBtn}>
              <SvgIcon
                name="tab-mine"
                rawSize={24}
                color={wyCookie ? (theme.isMonochrome ? theme['c-primary'] : '#E54D42') : theme['c-font-label']}
              />
            </FrostedGlass>
          </TouchableOpacity>

          <FrostedGlass
            cornerRadius={23}
            paused={paused}
            accessibilityLabel={t('drawer_toggle_theme')}
            style={styles.themeCapsule}
          >
            <ThemeMode compact />
          </FrostedGlass>
        </View>

        <ScrollView contentContainerStyle={styles.groups} showsVerticalScrollIndicator={false}>
          <View style={card}>{mainCategories.map(renderCategoryItem)}</View>
          <View style={card}>{secondaryCategories.map(renderCategoryItem)}</View>
        </ScrollView>
      </Animated.View>
    )
  },
)

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    paddingLeft: 12,
    paddingRight: 8,
    gap: 22,
    zIndex: 6,
  },
  groups: { gap: 24, paddingBottom: 104 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  circleBtn: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeCapsule: {
    flex: 1,
    maxWidth: 144,
    marginLeft: 6,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 9,
    gap: 5,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 60,
    paddingVertical: 14,
    paddingHorizontal: 11,
    borderRadius: 15,
  },
  itemIcon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1 },
  normalText: {
    fontWeight: '500',
  },
  activeText: {
    fontWeight: '700',
  },
})
