import { memo } from 'react'
import { TouchableOpacity, View } from 'react-native'
import TyMark from '../TyMark'
import { useNavActiveId, useStatusbarHeight } from '@/store/common/hook'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { createStyle } from '@/utils/tools'
import { BorderWidths } from '@/theme'
import {
  DRAWER_CATEGORIES,
  getDefaultNavIdForCategory,
  getDrawerCategoryForNavId,
  type DrawerCategoryId,
} from '../tabs'
import { setNavActiveId } from '@/core/common'
import { setPendingSettingScreen } from '@/screens/Home/Views/Setting'

const NAV_WIDTH = 72

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const navActiveId = useNavActiveId()
  const statusBarHeight = useStatusbarHeight()
  const activeCat = getDrawerCategoryForNavId(navActiveId)

  const handleSelect = (catId: DrawerCategoryId) => {
    if (catId === 'setting') {
      setPendingSettingScreen(null)
      setNavActiveId('nav_setting')
      return
    }
    setNavActiveId(getDefaultNavIdForCategory(catId))
  }

  return (
    <View
      style={{
        ...styles.container,
        backgroundColor: theme['c-content-background'],
        borderRightColor: theme['c-border-background'],
        paddingTop: statusBarHeight,
      }}
    >
      <View style={styles.header}>
        <TyMark size={24} />
      </View>

      <View style={styles.list}>
        {DRAWER_CATEGORIES.map(cat => {
          const selected = activeCat === cat.id
          const color = selected ? theme['c-primary-font'] : theme['c-font-label']
          return (
            <TouchableOpacity
              key={cat.id}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[
                styles.item,
                selected ? { backgroundColor: theme['c-primary-background-hover'] } : null,
              ]}
              onPress={() => handleSelect(cat.id)}
            >
              <SvgIcon name={cat.icon} size={20} color={color} />
              <Text size={11} color={color} style={selected ? styles.activeLabel : undefined}>
                {t(cat.labelKey)}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
})

const styles = createStyle({
  container: {
    flexGrow: 0,
    width: NAV_WIDTH,
    borderRightWidth: BorderWidths.normal,
    paddingBottom: 12,
  },
  header: {
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    flex: 1,
    gap: 6,
    paddingHorizontal: 6,
  },
  item: {
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  activeLabel: {
    fontWeight: '600',
  },
})
