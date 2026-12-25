import { memo, useCallback, useRef } from 'react'
import { Platform, View } from 'react-native'
import SubTitle from '../../components/SubTitle'
import Button from '../../components/Button'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import FileSelect, { type FileSelectType } from '@/components/common/FileSelect'
import { createStyle, toast } from '@/utils/tools'
import Text from '@/components/common/Text'
import { privateStorageDirectoryPath, mkdir, copyFile, unlink, existsFile } from '@/utils/fs'
import { pickBackgroundImage } from '@/utils/nativeModules/utils'

const BG_PIC_DIR = privateStorageDirectoryPath + '/backgrounds'

const removeOldBgFile = async (oldUri: string, keepUri?: string) => {
  if (!oldUri || oldUri === keepUri) return
  if (!oldUri.startsWith('file://' + BG_PIC_DIR)) return
  try {
    const rawPath = oldUri.replace('file://', '')
    if (await existsFile(rawPath)) {
      await unlink(rawPath)
    }
  } catch (e) {
    console.error('删除旧背景图片失败:', e)
  }
}

export default memo(() => {
  const customBgPath = useSettingValue('theme.customBgPicPath')
  const fileSelectRef = useRef<FileSelectType>(null)
  const pickingRef = useRef(false)

  const handleFallbackFileSelect = useCallback(() => {
    fileSelectRef.current?.show(
      {
        title: '选择背景图片',
        dirOnly: false,
        filter: ['jpg', 'jpeg', 'png', 'webp'],
      },
      async path => {
        if (!path) return
        try {
          await mkdir(BG_PIC_DIR)
          const rawExt = path.split('/').pop()?.split('.').pop()?.split('?')[0]?.toLowerCase() ?? ''
          const extension = /^(jpe?g|png|webp|gif)$/.test(rawExt) ? rawExt : 'jpg'
          const newFileName = `bg_${Date.now()}.${extension}`
          const newPath = `${BG_PIC_DIR}/${newFileName}`
          await copyFile(path, newPath)
          const nextUri = `file://${newPath}`
          await removeOldBgFile(customBgPath, nextUri)
          updateSetting({ 'theme.customBgPicPath': nextUri })
          toast('背景设置成功')
        } catch (error: any) {
          console.error('设置背景图片失败:', error)
          toast(`设置背景图片失败: ${error?.message || '未知错误'}`, 'long')
        }
      },
    )
  }, [customBgPath])

  const handleSelectPath = useCallback(async () => {
    if (pickingRef.current) return
    if (Platform.OS !== 'android') {
      handleFallbackFileSelect()
      return
    }
    pickingRef.current = true
    try {
      // 优先拉起 Android 原生相册安全访问（Photo Picker），直接安全拷贝至私有背景目录
      const pickedUri = await pickBackgroundImage()
      if (!pickedUri) return
      await removeOldBgFile(customBgPath, pickedUri)
      updateSetting({ 'theme.customBgPicPath': pickedUri })
      toast('背景设置成功')
    } catch (error: any) {
      console.error('相册选择背景图片失败:', error)
      toast(`设置背景图片失败: ${error?.message || '未知错误'}`, 'long')
    } finally {
      pickingRef.current = false
    }
  }, [customBgPath, handleFallbackFileSelect])

  const handleClearPath = useCallback(async () => {
    await removeOldBgFile(customBgPath)
    updateSetting({ 'theme.customBgPicPath': '' })
  }, [customBgPath])

  return (
    <>
      <SubTitle title={'自定义背景'}>
        {customBgPath ? (
          <Text style={styles.path} numberOfLines={2}>
            当前: {customBgPath}
          </Text>
        ) : null}
        <View style={styles.btns}>
          <Button onPress={() => { void handleSelectPath() }}>{'选择图片'}</Button>
          <Button onPress={() => { void handleClearPath() }}>{'清除背景'}</Button>
        </View>
      </SubTitle>
      <FileSelect ref={fileSelectRef} />
    </>
  )
})

const styles = createStyle({
  path: {
    marginBottom: 10,
  },
  btns: {
    flexDirection: 'row',
  },
})
