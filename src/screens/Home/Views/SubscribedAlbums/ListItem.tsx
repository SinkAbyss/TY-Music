import { memo, useCallback } from 'react'
import { View, TouchableOpacity } from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { createStyle, toast } from '@/utils/tools'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useIsWyAlbumSubscribed } from '@/store/user/hook'
import wyApi from '@/utils/musicSdk/wy/user'
import { addWySubscribedAlbum, removeWySubscribedAlbum } from '@/store/user/action'
import { formatSingerName } from '@/utils/musicSdk/utils'
import { type SubscribedAlbumInfo } from '@/store/user/state'


export default memo(({ item, showSubscribeButton = false }: { item: any, showSubscribeButton?: boolean }) => {
  const theme = useTheme()
  const surface = useCardSurface()
  const t = useI18n()
  const isSubscribed = useIsWyAlbumSubscribed(item.id)

  const handlePress = () => {
    const albumInfo = {
      id: String(item.id),
      name: item.name,
      author: formatSingerName(item.artists ?? [{ name: item.artistName }]),
      img: item.picUrl,
      desc: item.desc,
      source: 'wy',
      artists: item.artists,
      picUrl: item.picUrl,
      size: item.size,
      publishTime: item.publishTime,
    }
    navigations.pushAlbumDetailScreen(commonState.componentIds[commonState.componentIds.length - 1]?.id!, albumInfo)
  }

  const toggleSubscribe = useCallback((event) => {
    event.stopPropagation()
    const newSubState = !isSubscribed
    wyApi.subAlbum(String(item.id), newSubState).then(() => {
      toast(newSubState ? '收藏成功' : '取消收藏成功')
      if (newSubState) {
        const albumInfoForStore: SubscribedAlbumInfo = {
          id: item.id,
          name: item.name,
          picUrl: item.picUrl,
          artists: item.artists ?? [{ name: item.artistName, id: item.artistId }],
          publishTime: item.publishTime,
          size: item.size,
        }
        addWySubscribedAlbum(albumInfoForStore)
      } else {
        removeWySubscribedAlbum(item.id)
      }
    }).catch(err => {
      toast(`操作失败: ${err.message}`)
    })
  }, [isSubscribed, item])

  return (
    <TouchableOpacity style={[styles.container, { backgroundColor: surface }]} onPress={handlePress}>
      <Image url={item.picUrl} style={styles.artwork} />
      <View style={styles.info}>
        <Text size={15} style={{ fontWeight: '600' }} numberOfLines={1}>{item.name}</Text>
        <Text size={12} color={theme['c-font-label']} numberOfLines={1}>{formatSingerName(item.artists ?? [{ name: item.artistName }])}</Text>
        <Text size={12} color={theme['c-font-label']}>
          {t('track_total', { count: item.size })}
        </Text>
      </View>
      {showSubscribeButton ? (
        <TouchableOpacity style={styles.subscribeButton} onPress={toggleSubscribe}>
          <SvgIcon name={isSubscribed ? 'heart-filled' : 'heart-outline'} color={isSubscribed ? theme['c-liked'] : theme['c-font-label']} size={20} />
        </TouchableOpacity>
      ) : <SvgIcon name="chevron-right" size={17} color={theme['c-font-label']} />}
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
    justifyContent: 'center',
  },
  subscribeButton: {
    padding: 10,
  },
})
