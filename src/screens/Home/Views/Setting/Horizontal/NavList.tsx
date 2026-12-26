import { useHeaderTopInset } from '@/screens/Home/Vertical/homeOverlayBridge'
import { ScrollView, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { groups, pages, type LayoutProps } from '../Main'

type Props = Pick<LayoutProps, 'selected' | 'onSelect'> & { compact?: boolean }

export default function NavList({ selected, onSelect, compact }: Props) {
  const topInset = useHeaderTopInset()
  const theme = useTheme()
  const t = useI18n()
  const accent = theme['c-primary-font']
  const borderColor = theme['c-border-background']
  return (
    <ScrollView contentContainerStyle={compact ? styles.rail : [styles.menu, { paddingTop: topInset + 12 }]}>
      {groups.map(([heading, ids]) => (
        <View key={heading} style={styles.group}>
          <Text size={13} color={accent} style={styles.heading} accessibilityRole="header">
            {t(heading)}
          </Text>
          <View style={[styles.card, { borderColor }, compact && styles.flat]}>
            {ids.map((id, index) => {
              const [, icon] = pages[id]
              const active = selected === id
              const title = t(`setting_${id}`)
              return (
                <TouchableOpacity
                  key={id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={title}
                  onPress={() => onSelect(id)}
                  style={[styles.row, active && { backgroundColor: theme['c-primary-background-hover'] }]}
                >
                  {!compact && <View style={styles.icon}><Icon name={icon} color={accent} size={19} /></View>}
                  <View style={[styles.body, { borderColor }, index > 0 && !compact && styles.divider]}>
                    <View style={styles.label}>
                      <Text size={compact ? 15 : 16} color={active ? accent : theme['c-font']}>{title}</Text>
                      <Text size={12} style={styles.hint} color={theme['c-font-label']}>{t(`setting_h_${id}`)}</Text>
                    </View>
                    {!compact && id === 'version' && <Text size={13} color={theme['c-font-label']}>{process.versions.app}</Text>}
                    {!compact && <Icon name="chevron-right" size={14} color={theme['c-font-label']} />}
                  </View>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  )
}

const styles = createStyle({
  menu: { paddingHorizontal: 14, paddingBottom: 96 },
  rail: { paddingVertical: 12 },
  group: { marginBottom: 16 },
  heading: { marginLeft: 12, marginBottom: 7 },
  card: { borderRadius: 14, borderWidth: 1, overflow: 'hidden' },
  flat: { borderWidth: 0, borderRadius: 0 },
  row: { flexDirection: 'row', paddingLeft: 12, alignItems: 'center' },
  icon: { width: 33, alignItems: 'flex-start' },
  body: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingRight: 12, paddingVertical: 9 },
  divider: { borderTopWidth: 0.5 },
  label: { flex: 1, paddingRight: 6 },
  hint: { marginTop: 3 },
})
