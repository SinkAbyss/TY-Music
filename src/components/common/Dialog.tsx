import { useImperativeHandle, forwardRef, useRef } from 'react'
import { StyleSheet, View, TouchableOpacity } from 'react-native'

import Modal, { type ModalType } from './Modal'
import { SvgIcon } from './SvgIcon'
import { useI18n } from '@/lang'
import { useKeyboard } from '@/utils/hooks'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'

const styles = StyleSheet.create({
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalView: {
    maxWidth: '90%',
    minWidth: '60%',
    maxHeight: '78%',
    borderRadius: 24,
    overflow: 'hidden',
    elevation: 6,
    paddingBottom: 6,
  },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8,
    minHeight: 52, flexShrink: 0,
  },
  title: { flex: 1, fontWeight: '700', paddingVertical: 10 },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})

export interface DialogProps {
  onHide?: () => void
  keyHide?: boolean
  bgHide?: boolean
  closeBtn?: boolean
  title?: string
  children: React.ReactNode | React.ReactNode[]
  height?: number | `${number}%`
}

export interface DialogType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<DialogType, DialogProps>(
  (
    {
      onHide,
      keyHide = true,
      bgHide = true,
      closeBtn = true,
      title = '',
      children,
      height,
    }: DialogProps,
    ref
  ) => {
    const theme = useTheme()
    const t = useI18n()
    const { keyboardShown, keyboardHeight } = useKeyboard()
    const modalRef = useRef<ModalType>(null)

    useImperativeHandle(ref, () => ({
      setVisible(visible: boolean) {
        modalRef.current?.setVisible(visible)
      },
    }))

    const closeBtnComponent = closeBtn && (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={t('close')}
        style={styles.closeBtn}
        onPress={() => modalRef.current?.setVisible(false)}
      >
        <View style={{ padding: 6, borderRadius: 16, backgroundColor: theme['c-button-background'] }}>
          <SvgIcon name="close-x" rawSize={19} color={theme['c-font']} />
        </View>
      </TouchableOpacity>
    )

    return (
      <Modal
        onHide={onHide}
        keyHide={keyHide}
        bgHide={bgHide}
        bgColor="rgba(10,20,36,0.42)"
        ref={modalRef}
      >
        <View style={{ ...styles.centeredView, paddingBottom: keyboardShown ? keyboardHeight : 0 }}>
          <View
            style={{ ...styles.modalView, height, backgroundColor: theme['c-content-background'] }}
            onStartShouldSetResponder={() => true}
          >
            {!!(title || closeBtn) && (
              <View style={styles.header}>
                <Text size={17} style={styles.title} numberOfLines={2}>{title}</Text>
                {closeBtnComponent}
              </View>
            )}
            {children}
          </View>
        </View>
      </Modal>
    )
  }
)
