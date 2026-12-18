import { useState, type ReactElement } from 'react'
import { TouchableOpacity, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import Text from '@/components/common/Text'
import { NAV_MENUS, type NAV_ID_Type } from '@/config/constant'
import { useI18n } from '@/lang'
import { useNavActiveId } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { scaleSizeW } from '@/utils/pixelRatio'
import { createStyle } from '@/utils/tools'

const neteaseIds = new Set<NAV_ID_Type>([
  'nav_daily_rec', 'nav_listening_rank', 'nav_followed_artists', 'nav_subscribed_albums', 'nav_my_playlist',
])

const styles = createStyle({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 25, paddingVertical: 13 },
  rail: { justifyContent: 'center', paddingHorizontal: 0, paddingVertical: 15 },
  label: { flex: 1, paddingLeft: 20 },
  nested: { paddingLeft: 20 },
  marker: { position: 'absolute', right: 5 },
})

interface Props {
  compact?: boolean
  renderItem: (menu: (typeof NAV_MENUS)[number]) => ReactElement
}

export default function NavMenus({ compact = false, renderItem }: Props) {
  const t = useI18n()
  const theme = useTheme()
  const activeId = useNavActiveId()
  const navStatus = useSettingValue('common.navStatus')
  const visible = NAV_MENUS.filter(({ id }) =>
    id !== 'nav_play_history' && (id === 'nav_search' || id === 'nav_setting' || (navStatus[id] ?? true))
  )
  const children = visible.filter(({ id }) => neteaseIds.has(id))
  const active = children.some(({ id }) => id === activeId)
  const [expanded, setExpanded] = useState(active)
  const color = active ? theme['c-primary-font-active'] : theme['c-font-label']
  const label = t('nav_my_netease')
  const size = scaleSizeW(20)
  const arrow = scaleSizeW(12)

  return (
    <>
      {visible.map(menu => {
        if (!neteaseIds.has(menu.id)) return renderItem(menu)
        if (menu !== children[0]) return null
        return (
          <View key="netease">
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ expanded }}
              onPress={() => setExpanded(value => !value)}
              style={[
                styles.row,
                compact && styles.rail,
                active && !expanded && { backgroundColor: theme['c-primary-background-hover'] },
              ]}
            >
              <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
                <Path d="M7 18H6a5 5 0 0 1-.6-10A7 7 0 0 1 19 9a4.6 4.6 0 0 1 0 9h-1" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
                <Path d="M14 17V9l4 1.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                <Path d="M14 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0" fill={color} />
              </Svg>
              {!compact && <Text style={styles.label} color={active ? theme['c-primary-font'] : undefined} numberOfLines={1}>{label}</Text>}
              <View style={compact ? styles.marker : undefined}>
                <Svg width={arrow} height={arrow} viewBox="0 0 12 12">
                  <Path d={expanded ? 'M2 4l4 4 4-4' : 'M4 2l4 4-4 4'} fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </View>
            </TouchableOpacity>
            {expanded && (
              <View style={[!compact && styles.nested, { backgroundColor: theme['c-primary-light-700-alpha-500'] }]}>
                {children.map(renderItem)}
              </View>
            )}
          </View>
        )
      })}
    </>
  )
}
