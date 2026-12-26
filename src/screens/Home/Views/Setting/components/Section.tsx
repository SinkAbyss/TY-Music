import { Children } from 'react'
import { StyleSheet, View } from 'react-native'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'

export default function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  const theme = useTheme()
  const backgroundColor = useCardSurface()
  const borderColor = theme['c-border-background']
  return (
    <View style={[styles.card, { backgroundColor, borderColor }]}>
      {title && (
        <Text accessibilityRole="header" size={16} color={theme['c-primary-font']} style={styles.title}>
          {title}
        </Text>
      )}
      {Children.toArray(children).map((child, index) => (
        <View key={index} style={index > 0 && [styles.divider, { borderColor }]}>
          {child}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 8, marginBottom: 18 },
  title: { fontWeight: '700', paddingTop: 8, paddingBottom: 6 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth },
})
