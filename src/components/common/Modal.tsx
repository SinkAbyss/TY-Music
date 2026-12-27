// import { createStyle } from '@/utils/tools'
import { useImperativeHandle, forwardRef, useLayoutEffect, useRef, useState, useMemo } from 'react'
import { Modal, TouchableWithoutFeedback, View, type ModalProps as _ModalProps } from 'react-native'
import { useStatusbarHeight } from '@/store/common/hook'
// import { useWindowSize } from '@/utils/hooks'

// const styles = createStyle({
//   container: {
//     flex: 1,
//   },
//   // mask: {
//   //   position: 'absolute',
//   //   top: 0,
//   //   left: 0,
//   //   bottom: 0,
//   //   right: 0,
//   //   // width: '100%',
//   //   // height: '100%',
//   // },
// })

export interface ModalProps extends Omit<_ModalProps, 'visible'> {
  onHide?: () => void
  /**
   * 按返回键是否隐藏
   */
  keyHide?: boolean
  /**
   * 点击背景是否隐藏
   */
  bgHide?: boolean
  /**
   * 背景颜色
   */
  bgColor?: string
  /**
   * 是否填充状态栏
   */
  statusBarPadding?: boolean
}

export interface ModalType {
  setVisible: (visible: boolean) => void
}

// RN Modal 的触摸仍可沿 React 树被外层 PanResponder 捕获。
let visibleModalCount = 0

export function isModalVisible() {
  return visibleModalCount > 0
}

function trackModalVisibility(visible: boolean) {
  if (!visible) return
  visibleModalCount++
  return () => { visibleModalCount-- }
}

export function useModalVisibility(visible: boolean) {
  useLayoutEffect(() => trackModalVisibility(visible), [visible])
}

export default forwardRef<ModalType, ModalProps>(
  (
    {
      onHide = () => {},
      keyHide = true,
      bgHide = true,
      bgColor = 'rgba(0,0,0,0)',
      statusBarPadding = true,
      children,
      ...props
    }: ModalProps,
    ref
  ) => {
    const [visible, setVisible] = useState(false)
    const requested = useRef(false)
    const statusBarHeight = useStatusbarHeight()
    useModalVisibility(visible)

    const changeVisibility = (next: boolean) => {
      if (requested.current === next) return
      requested.current = next
      setVisible(next)
      if (!next) onHide()
    }
    useImperativeHandle(ref, () => ({ setVisible: changeVisibility }))

    const memoChildren = useMemo(() => children, [children])

    return (
      <Modal
        animationType="fade"
        transparent={true}
        hardwareAccelerated={true}
        statusBarTranslucent={true}
        visible={visible}
        onRequestClose={() => { if (keyHide) changeVisibility(false) }}
        {...props}
      >
        {/* <StatusBar /> */}
        {/* <View style={{ flex: 1, paddingTop: statusBarPadding ? StatusBar.currentHeight : 0 }}> */}
        {bgHide ? (
          <TouchableWithoutFeedback
            style={{ flex: 1, paddingTop: statusBarPadding ? statusBarHeight : 0 }}
            onPress={() => changeVisibility(false)}
          >
            <View style={{ flex: 1, backgroundColor: bgColor }}>{memoChildren}</View>
          </TouchableWithoutFeedback>
        ) : (
          <View style={{ flex: 1, backgroundColor: bgColor }}>{memoChildren}</View>
        )}
        {/* </View> */}
      </Modal>
    )
  }
)
