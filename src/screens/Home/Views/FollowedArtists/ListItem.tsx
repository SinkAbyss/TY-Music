import { memo, useState } from 'react'
import {View, TouchableOpacity} from 'react-native'
import Image from '@/components/common/Image'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import {createStyle, toast} from '@/utils/tools'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { SvgIcon } from '@/components/common/SvgIcon'
import wyApi from '@/utils/musicSdk/wy/user'
import { useIsWyArtistFollowed } from '@/store/user/hook'
import { addWyFollowedArtist, removeWyFollowedArtist } from '@/store/user/action'
import {FollowedArtistInfo} from "@/store/user/state.ts";

export default memo(({ artist, showFollowButton = false }: { artist: any, showFollowButton?: boolean }) => {
  const theme = useTheme()
  const surface = useCardSurface()
  const t = useI18n()
  const isFollowed = useIsWyArtistFollowed(artist.id)

  const handleFollow = (event) => {
    event.stopPropagation()
    const newFollowState = !isFollowed
    wyApi.followSinger(String(artist.id), newFollowState).then(() => {
      toast(newFollowState ? '关注成功' : '取消关注成功')
      if (newFollowState) {
        const artistInfoForStore: FollowedArtistInfo = {
          id: artist.id,
          name: artist.name,
          alias: artist.alias ? artist.alias[0] : null,
          albumSize: artist.albumSize,
          picUrl: artist.picUrl,
          img1v1Url: artist.picUrl,
        }
        addWyFollowedArtist(artistInfoForStore)
      } else {
        removeWyFollowedArtist(artist.id)
      }
    }).catch(err => {
      toast(`操作失败: ${err.message}`)
    })
  }

  const handlePress = () => {
    navigations.pushArtistDetailScreen(commonState.componentIds[commonState.componentIds.length - 1]?.id, { id: String(artist.id), name: artist.name });
  }
  const alias = artist.alias && artist.alias.length ? ` ${artist.alias[0]}` : ''

  return (
    <TouchableOpacity style={[styles.container, { backgroundColor: surface }]} onPress={handlePress}>
      <Image url={artist.picUrl || artist.img1v1Url} style={styles.avatar} />
      <View style={styles.info}>
        <Text size={15} style={{ fontWeight: '600' }} numberOfLines={1}>
          {artist.name}
          {alias ? <Text size={12} color={theme['c-font-label']}>{alias}</Text> : null}
        </Text>
        <Text size={12} color={theme['c-font-label']}>{t('artist_albums', { count: artist.albumSize })}</Text>
      </View>
      {showFollowButton ? (
        <TouchableOpacity style={styles.followButton} onPress={handleFollow}>
          <SvgIcon name={isFollowed ? 'heart-filled' : 'heart-outline'} color={isFollowed ? theme['c-liked'] : theme['c-font-label']} size={20} />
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
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 50,
  },
  info: {
    flex: 1,
    gap: 4,
  },
  followButton: {
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: 15,
  },
})
