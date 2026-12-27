import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { Animated, StyleSheet, View, TouchableOpacity, TouchableWithoutFeedback } from 'react-native'

import { PullDownDismissView } from './PullDownDismissView'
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
  bottomSheet: {
    width: '100%',
    maxHeight: '78%',
    minHeight: '20%',
    flexShrink: 1,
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

const AnimatedPullDown = Animated.createAnimatedComponent(PullDownDismissView)

function BottomSheet({
  translateY,
  children,
  onDismiss,
}: {
  translateY: Animated.Value
  children: React.ReactNode
  onDismiss: () => void
}) {
  const height = useRef(0)
  const settle = (dy: number, vy: number) => {
    const sheetHeight = height.current || 320
    const dismiss = dy > Math.min(96, sheetHeight * 0.3) || (dy > 16 && vy > 0.5)
    Animated.spring(translateY, {
      toValue: dismiss ? sheetHeight : 0,
      velocity: (dismiss ? Math.max(0, vy) : Math.min(0, vy)) * 1000,
      stiffness: 295,
      damping: 34.4,
      overshootClamping: true,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && dismiss) onDismiss()
    })
  }

  return (
    <AnimatedPullDown
      style={[styles.bottomSheet, { transform: [{ translateY }] }]}
      onLayout={event => { height.current = event.nativeEvent.layout.height }}
      onPullStart={() => translateY.stopAnimation()}
      onPullMove={({ nativeEvent }) => translateY.setValue(Math.max(0, nativeEvent.dy))}
      onPullEnd={({ nativeEvent }) => settle(nativeEvent.dy, nativeEvent.vy)}
      onPullCancel={() => settle(0, 0)}
    >
      {children}
    </AnimatedPullDown>
  )
}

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
    const [sheetTranslateY] = useState(() => new Animated.Value(0))

    useImperativeHandle(ref, () => ({
      setVisible(visible: boolean) {
        if (visible) {
          sheetTranslateY.stopAnimation()
          sheetTranslateY.setValue(0)
        }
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
              flexGrow: 1,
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

    const content = (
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
    )

    return (
      <Modal
        onHide={() => {
          sheetTranslateY.stopAnimation()
          sheetTranslateY.setValue(0)
          onHide()
        }}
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
          {position === 'bottom' ? (
            <BottomSheet
              translateY={sheetTranslateY}
              onDismiss={() => modalRef.current?.setVisible(false)}
            >
              {content}
            </BottomSheet>
          ) : content}
          {contentAfterBackdrop ? null : backdrop}
        </View>
      </Modal>
    )
  }
)
