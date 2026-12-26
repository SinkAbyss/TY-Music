import { forwardRef, useImperativeHandle, useRef } from 'react'
import { View, ScrollView } from 'react-native'
import Dialog, { type DialogType } from './Dialog'
import Button from './Button'
import { createStyle } from '@/utils/tools'
import { useI18n } from '@/lang/index'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'

const styles = createStyle({
  main: { flexShrink: 1, marginTop: 10, marginBottom: 22 },
  content: { flexGrow: 0, paddingHorizontal: 20 },
  btns: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingBottom: 10 },
  btn: {
    flex: 1, padding: 10, minHeight: 46, alignItems: 'center', justifyContent: 'center',
    borderRadius: 15, overflow: 'hidden',
  },
})

export interface ConfirmAlertProps {
  onCancel?: () => void
  onHide?: () => void
  onConfirm?: () => void
  keyHide?: boolean
  bgHide?: boolean
  closeBtn?: boolean
  title?: string
  text?: string
  cancelText?: string
  confirmText?: string
  showConfirm?: boolean
  disabledConfirm?: boolean
  reverseBtn?: boolean
  children?: React.ReactNode | React.ReactNode[]
}

export interface ConfirmAlertType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<ConfirmAlertType, ConfirmAlertProps>(
  (
    {
      onHide,
      onCancel,
      onConfirm = () => {},
      keyHide,
      bgHide,
      closeBtn,
      title = '',
      text = '',
      cancelText = '',
      confirmText = '',
      showConfirm = true,
      disabledConfirm = false,
      children,
      reverseBtn = false,
    }: ConfirmAlertProps,
    ref
  ) => {
    const theme = useTheme()
    const t = useI18n()

    const dialogRef = useRef<DialogType>(null)

    useImperativeHandle(ref, () => ({
      setVisible(visible: boolean) {
        dialogRef.current?.setVisible(visible)
      },
    }))

    const handleCancel = () => {
      onCancel?.()
      dialogRef.current?.setVisible(false)
    }

    return (
      <Dialog
        onHide={onHide}
        keyHide={keyHide}
        bgHide={bgHide}
        closeBtn={closeBtn}
        title={title}
        ref={dialogRef}
      >
        <View style={styles.main}>
          <ScrollView style={styles.content} keyboardShouldPersistTaps={'always'}>
            {children ?? <Text>{text}</Text>}
          </ScrollView>
        </View>
        <View style={[styles.btns, reverseBtn && { flexDirection: 'row-reverse' }]}>
          <Button
            style={{
              ...styles.btn,
              backgroundColor: theme['c-button-background'],
            }}
            onPress={handleCancel}
          >
            <Text color={theme['c-button-font']}>{cancelText || t('cancel')}</Text>
          </Button>
          {showConfirm ? (
            <Button
              style={{
                ...styles.btn,
                backgroundColor: theme['c-primary-font'],
              }}
              onPress={onConfirm}
              disabled={disabledConfirm}
            >
              <Text style={{ fontWeight: '700' }} color={theme['c-content-background']}>{confirmText || t('confirm')}</Text>
            </Button>
          ) : null}
        </View>
      </Dialog>
    )
  }
)
