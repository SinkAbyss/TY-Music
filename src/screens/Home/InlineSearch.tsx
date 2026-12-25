import { useCallback, useContext, useLayoutEffect, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'
import Input from '@/components/common/Input'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { HomeLeafContext, useHomeBack, useHomeHeader } from './HomeInteractionContext'

export function useInlineSearch(showBack: boolean, title?: string, listId?: string) {
  const leaf = useContext(HomeLeafContext)
  const t = useI18n()
  const theme = useTheme()
  const [text, setText] = useState<string | null>(null)
  const open = useCallback(() => setText(current => current ?? ''), [])
  const close = useCallback(() => setText(null), [])
  useLayoutEffect(() => {
    close()
  }, [leaf?.active, listId, close])

  useHomeHeader({ showBack: showBack || text !== null, title, onSearch: open })
  useHomeBack(text !== null, close, true)

  const bar = text !== null && (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, minHeight: 44 }}>
      <Input
        autoFocus
        clearBtn
        value={text}
        onChangeText={setText}
        placeholder={t(leaf?.navId === 'nav_local_music' ? 'search_local_music' : 'search_in_playlist')}
        style={{ backgroundColor: theme['c-primary-input-background'] }}
      />
      <TouchableOpacity accessibilityRole="button" onPress={close} style={{ padding: 10 }}>
        <Text size={14} color={theme['c-primary-font']}>{t('close')}</Text>
      </TouchableOpacity>
    </View>
  )
  return { bar, open, close, query: text?.trim().toLowerCase() ?? '' }
}
