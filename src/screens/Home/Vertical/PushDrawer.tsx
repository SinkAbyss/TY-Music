import { memo, useCallback } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useTheme } from '@/store/theme/hook'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { setNavActiveId } from '@/core/common'
import { setTheme } from '@/core/theme'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'
import FrostedGlass from '@/components/common/FrostedGlass'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import {
  DRAWER_CATEGORIES,
  getDrawerCategoryForNavId,
  type DrawerCategoryId,
} from '../tabs'

interface PushDrawerProps {
  width: number
  paused?: boolean
  onSelectCategory: (id: DrawerCategoryId) => void
  onClose: () => void
}

const mainCategories = DRAWER_CATEGORIES.filter(item => item.group === 'main')
const secondaryCategories = DRAWER_CATEGORIES.filter(item => item.group === 'secondary')

export default memo(({ width, paused = false, onSelectCategory, onClose }: PushDrawerProps) => {
  const theme = useTheme()
  const t = useI18n()
  const navActiveId = useNavActiveId()
  const statusBarHeight = useStatusbarHeight()
  const wyCookie = useSettingValue('common.wy_cookie')
  const lightThemeId = useSettingValue('theme.lightId') || 'tianyi_light'
  const darkThemeId = useSettingValue('theme.darkId') || 'tianyi_dark'

  const activeCategory = getDrawerCategoryForNavId(navActiveId)

  const handleToggleLightDark = useCallback(() => {
    setTheme(theme.isDark ? lightThemeId : darkThemeId)
  }, [theme.isDark, lightThemeId, darkThemeId])

  const handleOpenAccount = useCallback(() => {
    setPendingSettingScreen('netease')
    setNavActiveId('nav_setting')
    onClose()
  }, [onClose])

  const cardBg = theme.isDark ? 'rgba(255, 255, 255, 0.065)' : 'rgba(255, 255, 255, 0.78)'
  const activeBg = theme.isDark ? 'rgba(56, 168, 232, 0.22)' : 'rgba(56, 168, 232, 0.14)'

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
          <SvgIcon name={cat.icon} size={18} color={cat.accentColor} />
        </View>
        <Text
          size={14}
          color={theme['c-font']}
          style={active ? styles.activeText : styles.normalText}
          numberOfLines={1}
        >
          {t(cat.labelKey)}
        </Text>
      </TouchableOpacity>
    )
  }

  return (
    <View
      style={[
        styles.container,
        {
          width,
          paddingTop: statusBarHeight + 14,
          backgroundColor: theme.isDark ? '#11181C' : '#EFF5F7',
        },
      ]}
    >
      {/* 顶部账号圆钮 + 明暗主题快捷切换胶囊 */}
      <View style={styles.topRow}>
        <TouchableOpacity
          activeOpacity={0.78}
          accessibilityRole="button"
          accessibilityLabel={t('drawer_account_entry')}
          onPress={handleOpenAccount}
        >
          <FrostedGlass cornerRadius={20} paused={paused} style={styles.circleBtn}>
            <SvgIcon
              name="album-disc"
              size={18}
              color={wyCookie ? '#E54D42' : theme['c-font-label']}
            />
          </FrostedGlass>
        </TouchableOpacity>

        <FrostedGlass cornerRadius={20} paused={paused} style={styles.themeCapsule}>
          <TouchableOpacity
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={t('drawer_toggle_theme')}
            onPress={handleToggleLightDark}
            style={styles.themeToggleBtn}
          >
            <SvgIcon
              name={theme.isDark ? 'moon' : 'sun'}
              size={17}
              color={theme.isDark ? '#7CD8FF' : '#F59E0B'}
            />
            <Text size={12} color={theme['c-font']} style={styles.themeLabel}>
              {t(theme.isDark ? 'drawer_theme_dark' : 'drawer_theme_light')}
            </Text>
          </TouchableOpacity>
        </FrostedGlass>
      </View>

      {/* 主分组：发现 / 网易云 / 音乐库 */}
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        {mainCategories.map(renderCategoryItem)}
      </View>

      {/* 次分组：我的 / 设置 */}
      <View style={[styles.card, { backgroundColor: cardBg }]}>
        {secondaryCategories.map(renderCategoryItem)}
      </View>
    </View>
  )
})

const styles = createStyle({
  container: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingBottom: 96,
    gap: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  circleBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeCapsule: {
    height: 40,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  themeLabel: {
    fontWeight: '500',
  },
  card: {
    borderRadius: 22,
    padding: 6,
    gap: 2,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  itemIcon: {
    width: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  normalText: {
    fontWeight: '500',
  },
  activeText: {
    fontWeight: '700',
  },
})
