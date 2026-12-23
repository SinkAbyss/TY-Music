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
import { PRIMARY_TABS, getPrimaryTabForNavId } from '../tabs'
import { switchPrimaryTab } from '../Vertical/BottomTabBar'

const NAV_WIDTH = 72

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const navActiveId = useNavActiveId()
  const statusBarHeight = useStatusbarHeight()
  const activeTab = getPrimaryTabForNavId(navActiveId)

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
        {PRIMARY_TABS.map(tab => {
          const selected = activeTab === tab.id
          const color = selected ? theme['c-primary-font'] : theme['c-font-label']
          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.75}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[
                styles.item,
                selected ? { backgroundColor: theme['c-primary-background-hover'] } : null,
              ]}
              onPress={() => switchPrimaryTab(tab.id, navActiveId)}
            >
              <SvgIcon name={tab.icon.slice(4)} size={20} color={color} />
              <Text size={11} color={color} style={selected ? styles.activeLabel : undefined}>
                {t(tab.labelKey)}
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
