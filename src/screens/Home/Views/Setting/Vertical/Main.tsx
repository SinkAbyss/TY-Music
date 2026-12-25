import { ScrollView, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import Main, { type LayoutProps } from '../Main'
import NavList from '../Horizontal/NavList'

export default function Vertical({ selected, onSelect, onBack }: LayoutProps) {
  const theme = useTheme()
  const t = useI18n()
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, display: selected ? 'none' : 'flex' }}>
        <NavList selected={selected} onSelect={onSelect} />
      </View>
      {selected && (
        <View style={{ flex: 1 }}>
          <TouchableOpacity
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={t('back') + ' · ' + t('nav_setting')}
            style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, alignSelf: 'flex-start' }}
          >
            <Icon name="chevron-left" size={18} color={theme['c-primary-font']} />
            <Text size={15} color={theme['c-primary-font']} style={{ marginLeft: 4 }}>{t('nav_setting')}</Text>
          </TouchableOpacity>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 15, paddingBottom: 96 }}>
            <Main id={selected} />
          </ScrollView>
        </View>
      )}
    </View>
  )
}
