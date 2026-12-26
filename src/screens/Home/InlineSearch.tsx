import { useCallback, useContext, useLayoutEffect, useState } from 'react'
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native'
import { SvgIcon } from '@/components/common/SvgIcon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useTheme } from '@/store/theme/hook'
import { setSpText } from '@/utils/pixelRatio'
import { HomeLeafContext, useHomeBack, useHomeHeader } from './HomeInteractionContext'

export function useInlineSearch(showBack: boolean, title?: string, listId?: string) {
  const leaf = useContext(HomeLeafContext)
  const t = useI18n()
  const theme = useTheme()
  const [text, setText] = useState<string | null>(null)
  const open = useCallback(() => setText(current => current ?? ''), [])
  const close = useCallback(() => setText(null), [])
  // LazyPane 暂时隐藏时保留筛选结果，避免返回时相同偏移对应不同歌曲。
  useLayoutEffect(close, [listId, close])

  useHomeHeader({ showBack: showBack || text !== null, title, onSearch: open })
  useHomeBack(text !== null, close, true)

  const bar = text !== null && (
    <View style={styles.row}>
      <View style={[styles.capsule, { backgroundColor: theme['c-primary-input-background'] }]}>
        <SvgIcon name="search-glass" size={16} color={theme['c-font-label']} />
        <TextInput
          autoFocus
          autoCapitalize="none"
          autoComplete="off"
          returnKeyType="search"
          value={text}
          onChangeText={setText}
          placeholder={t(leaf?.navId === 'nav_local_music' ? 'search_local_music' : 'search_in_playlist')}
          placeholderTextColor={theme['c-font-label']}
          selectionColor={theme['c-primary-light-100-alpha-300']}
          style={[styles.input, { color: theme['c-font'], fontSize: setSpText(14) }]}
        />
        {text.length > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('play_detail_queue_clear')}
            onPress={() => setText('')}
            style={styles.clear}
          >
            <SvgIcon name="close-x" size={16} color={theme['c-font']} />
          </TouchableOpacity>
        )}
      </View>
      <TouchableOpacity accessibilityRole="button" onPress={close} style={styles.close}>
        <Text size={14} color={theme['c-primary-font']}>{t('close')}</Text>
      </TouchableOpacity>
    </View>
  )
  return { bar, open, close, text, setText, query: text?.trim().toLowerCase() ?? '' }
}

const styles = StyleSheet.create({
  row: {
    height: 48,
    flexGrow: 0,
    flexShrink: 0,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  capsule: {
    height: 36,
    flex: 1,
    borderRadius: 18,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: { flex: 1, height: 36, paddingHorizontal: 8, paddingVertical: 0 },
  clear: { width: 28, height: 28, justifyContent: 'center', alignItems: 'center' },
  close: { height: 48, justifyContent: 'center' },
})
