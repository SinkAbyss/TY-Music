import { memo } from 'react'
import { View, TouchableOpacity } from 'react-native'
import { createStyle } from '@/utils/tools'
import { type ListInfoItem } from '@/store/songlist/state'
import Text from '@/components/common/Text'
import { SvgIcon } from '@/components/common/SvgIcon'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { useCardSurface } from '@/store/theme/hook'
import Image from '@/components/common/Image'

export default memo(
  ({
    item,
    index,
    showSource,
    onPress,
  }: {
    item: ListInfoItem
    index: number
    showSource: boolean
    onPress: (item: ListInfoItem, index: number) => void
  }) => {
    const surface = useCardSurface()
    return (
      <View style={styles.column}>
        <TouchableOpacity
          activeOpacity={0.78}
          style={[styles.card, { backgroundColor: surface }]}
          onPress={() => onPress(item, index)}
        >
          <View style={styles.cover}>
            <Image
              url={item.img}
              nativeID={`${NAV_SHEAR_NATIVE_IDS.songlistDetail_pic}_from_${item.id}`}
              style={styles.image}
            />
            {showSource && <Text style={styles.source} size={10} color="#fff">{item.source}</Text>}
            {item.play_count != null && item.play_count !== '' && (
              <View style={styles.count}>
                <SvgIcon name="play-solid" size={10} color="#fff" />
                <Text size={10} color="#fff" numberOfLines={1} style={styles.number}>
                  {item.play_count}
                </Text>
              </View>
            )}
          </View>
          <Text size={13} style={styles.title} numberOfLines={2}>{item.name}</Text>
        </TouchableOpacity>
      </View>
    )
  }
)

const styles = createStyle({
  column: { width: '33.3333%', paddingHorizontal: 5, paddingVertical: 6 },
  card: { flex: 1, borderRadius: 15, overflow: 'hidden' },
  cover: { width: '100%', aspectRatio: 1 },
  image: { width: '100%', height: '100%', borderRadius: 15 },
  source: {
    position: 'absolute', top: 6, left: 6, paddingHorizontal: 6,
    borderRadius: 7, backgroundColor: 'rgba(0,0,0,0.55)',
  },
  count: {
    position: 'absolute', bottom: 6, right: 6, maxWidth: '90%',
    flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 3,
    borderRadius: 10, backgroundColor: 'rgba(0,0,0,0.62)',
  },
  number: { flexShrink: 1, fontVariant: ['tabular-nums'] },
  title: { fontWeight: '500', paddingHorizontal: 7, paddingVertical: 8 },
})
