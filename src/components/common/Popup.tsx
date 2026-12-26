import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import { StyleSheet, View, TouchableOpacity, TouchableWithoutFeedback } from 'react-native'

import Modal, { type ModalType } from './Modal'
import { SvgIcon } from './SvgIcon'
import { useI18n } from '@/lang'
import { useKeyboard } from '@/utils/hooks'
import { useTheme } from '@/store/theme/hook'
import Text from './Text'
import { useStatusbarHeight } from '@/store/common/hook'

const styles = StyleSheet.create({
  centeredView: {
    flex: 1,
    // justifyContent: 'flex-end',
    // alignItems: 'center',
  },
  backdrop: {
    flex: 1,
  },
  modalView: {
    overflow: 'hidden',
    elevation: 6,
    flexGrow: 0,
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8,
    minHeight: 52, flexShrink: 0,
  },
  title: { flex: 1, fontWeight: '700', paddingVertical: 10 },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginTop: 10 },
})

export interface PopupProps {
  onHide?: () => void
  keyHide?: boolean
  bgHide?: boolean
  closeBtn?: boolean
  position?: 'top' | 'left' | 'right' | 'bottom'
  title?: string
  children: React.ReactNode
}

export interface PopupType {
  setVisible: (visible: boolean) => void
}

export default forwardRef<PopupType, PopupProps>(
  (
    {
      onHide = () => {},
      keyHide = true,
      bgHide = true,
      closeBtn = true,
      position = 'bottom',
      title = '',
      children,
    }: PopupProps,
    ref
  ) => {
    const theme = useTheme()
    const t = useI18n()
    const { keyboardShown, keyboardHeight } = useKeyboard()
    const statusBarHeight = useStatusbarHeight()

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

    const [centeredViewStyle, modalViewStyle] = useMemo(() => {
      switch (position) {
        case 'top':
          return [
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              top: 0,
              justifyContent: 'flex-start',
            },
            {
              width: '100%',
              maxHeight: '78%',
              minHeight: '20%',
              // backgroundColor: 'white',
            },
          ] as const
        case 'left':
          return [
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              top: 0,
              flexDirection: 'row',
              justifyContent: 'flex-start',
            },
            {
              minWidth: '45%',
              maxWidth: '78%',
              height: '100%',
              paddingTop: statusBarHeight,
              // backgroundColor: 'white',
            },
          ] as const
        case 'right':
          return [
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              top: 0,
              flexDirection: 'row',
              justifyContent: 'flex-end',
            },
            {
              minWidth: '45%',
              maxWidth: '78%',
              height: '100%',
              paddingTop: statusBarHeight,
              // backgroundColor: 'white',
            },
          ] as const
        case 'bottom':
        default:
          return [
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              top: 0,
              justifyContent: 'flex-end',
            },
            {
              width: '100%',
              maxHeight: '78%',
              minHeight: '20%',
              // backgroundColor: 'white',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
            },
          ] as const
      }
    }, [position, statusBarHeight])

    const backdrop = bgHide ? (
      <TouchableWithoutFeedback onPress={() => modalRef.current?.setVisible(false)}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>
    ) : (
      <View style={styles.backdrop} />
    )
    const contentAfterBackdrop = position === 'bottom' || position === 'right'

    return (
      <Modal
        onHide={onHide}
        keyHide={keyHide}
        bgHide={false}
        bgColor="rgba(10,20,36,0.42)"
        ref={modalRef}
      >
        <View
          style={{
            ...styles.centeredView,
            ...centeredViewStyle,
            paddingBottom: keyboardShown ? keyboardHeight : 0,
          }}
        >
          {contentAfterBackdrop ? backdrop : null}
          <View
            style={{
              ...styles.modalView,
              ...modalViewStyle,
              backgroundColor: theme['c-content-background'],
            }}
          >
            {position === 'bottom' && (
              <View style={[styles.handle, { backgroundColor: theme['c-border-background'] }]} />
            )}
            {!!(title || closeBtn) && (
              <View style={styles.header}>
                <Text size={17} style={styles.title} numberOfLines={2}>{title}</Text>
                {closeBtnComponent}
              </View>
            )}
            {children}
          </View>
          {contentAfterBackdrop ? null : backdrop}
        </View>
      </Modal>
    )
  }
)
