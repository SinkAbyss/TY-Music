import { useCallback, useRef, forwardRef, useImperativeHandle, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { SvgIcon } from '@/components/common/SvgIcon'
import { useCardSurface, useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import Input, { type InputType, type InputProps } from '@/components/common/Input'
import { hideStartupGreeting } from '@/core/startupGreeting'

export interface SearchInputProps {
  onChangeText: (text: string) => void
  onSubmit: (text: string) => void
  onBlur: () => void
  onTouchStart: () => void
}

export interface SearchInputType {
  setText: (text: string) => void
  focus: () => void
  blur: () => void
}

export default forwardRef<SearchInputType, SearchInputProps>(
  ({ onChangeText, onSubmit, onBlur, onTouchStart }, ref) => {
    const theme = useTheme()
    const surface = useCardSurface()
    const t = useI18n()
    const [focused, setFocused] = useState(false)
    const [text, setText] = useState('')
    const inputRef = useRef<InputType>(null)

    useImperativeHandle(ref, () => ({
      setText(text) {
        setText(text)
      },
      focus() {
        inputRef.current?.focus()
      },
      blur() {
        inputRef.current?.blur()
      },
    }))

    const handleChangeText = (text: string) => {
      setText(text)
      onChangeText(text.trim())
    }

    const handleClearText = useCallback(() => {
      setText('')
      onChangeText('')
      onSubmit('')
    }, [onChangeText, onSubmit])

    const handleSubmit = useCallback<NonNullable<InputProps['onSubmitEditing']>>(
      ({ nativeEvent: { text } }) => {
        onSubmit(text)
      },
      [onSubmit]
    )

    return (
      <View style={[styles.pill, {
        backgroundColor: surface,
        borderColor: focused ? theme['c-primary-font'] : theme['c-border-background'],
      }]}>
        <SvgIcon name="search-glass" rawSize={20} color={focused ? theme['c-primary-font'] : theme['c-font-label']} />
        <Input
          ref={inputRef}
          placeholder={t('search_placeholder')}
          placeholderTextColor={theme['c-font-label']}
          returnKeyType="search"
          size={15}
          value={text}
          onChangeText={handleChangeText}
          onFocus={() => {
            hideStartupGreeting()
            setFocused(true)
          }}
          onBlur={() => {
            setFocused(false)
            onBlur()
          }}
          onSubmitEditing={handleSubmit}
          onTouchStart={onTouchStart}
        />
        {!!text && (
          <TouchableOpacity style={styles.clear} accessibilityRole="button" accessibilityLabel={t('setting_other_log_btn_clean')} onPress={handleClearText}>
            <SvgIcon name="close-x" rawSize={20} color={theme['c-font-label']} />
          </TouchableOpacity>
        )}
      </View>
    )
  }
)

const styles = StyleSheet.create({
  pill: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingLeft: 13, paddingRight: 5, borderWidth: 1, borderRadius: 30 },
  clear: { width: 38, height: 42, alignItems: 'center', justifyContent: 'center' },
})
