import { memo } from 'react'
import { View, TouchableOpacity } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { type ListInfoItem } from '@/store/songlist/state'
import { SvgIcon } from '@/components/common/SvgIcon'

export default memo(({ item, onPress }: { item: any, onPress: (info: ListInfoItem) => void }) => {
  const theme = useTheme()
  const surface = useCardSurface()
  const t = useI18n()

  const handlePress = () => {
    const playlistInfo: ListInfoItem = {
      id: String(item.id),
      name: item.name,
      author: item.creator?.nickname,
      img: item.coverImgUrl,
      play_count: item.playCount,
      desc: item.description,
      source: 'wy',
      userId: item.userId,
      total: item.trackCount,
    }
    onPress(playlistInfo)
  }

  return (
    <TouchableOpacity style={[styles.container, { backgroundColor: surface }]} onPress={handlePress}>
      <Image url={item.coverImgUrl} style={styles.artwork} />
      <View style={styles.info}>
        <Text size={15} style={{ fontWeight: '600' }} numberOfLines={2}>{item.name}</Text>
        {item.trackCount > 0 ? (
          <Text size={12} color={theme['c-font-label']}>{t('track_total', { count: item.trackCount })}</Text>
        ) : null}
      </View>
      <SvgIcon name="chevron-right" size={17} color={theme['c-font-label']} />
    </TouchableOpacity>
  )
})

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 11,
    marginHorizontal: 14,
    marginVertical: 4,
    borderRadius: 18,
    gap: 12,
  },
  artwork: {
    width: 56,
    height: 56,
    borderRadius: 13,
  },
  info: {
    flex: 1,
    gap: 4,
  },
})
