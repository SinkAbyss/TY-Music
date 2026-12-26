import { memo } from 'react'
import { View } from 'react-native'
import Text from '@/components/common/Text'

export default memo(({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={{ paddingVertical: 12 }}>
    <Text size={15} style={{ fontWeight: '600', marginBottom: 10 }}>{title}</Text>
    {children}
  </View>
))
