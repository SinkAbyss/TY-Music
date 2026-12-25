import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { AppState } from 'react-native'

import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'

import { toast } from '@/utils/tools'

import { useI18n } from '@/lang'
import {
  hideDesktopLyric,
  openDesktopLyricOverlayPermissionActivity,
  showDesktopLyric,
} from '@/core/desktopLyric'
import { updateSetting } from '@/core/common'

export interface DesktopLyricEnableType {
  setEnabled: (enabled: boolean) => void
}

export default forwardRef<DesktopLyricEnableType, {}>((props, ref) => {
  const t = useI18n()
  const [visible, setVisible] = useState(false)
  const confirmAlertRef = useRef<ConfirmAlertType>(null)
  const requestingPermission = useRef(false)

  const finishPermissionRequest = useCallback(() => {
    if (!requestingPermission.current) return
    requestingPermission.current = false
    setVisible(false)
    void showDesktopLyric()
      .then(() => updateSetting({ 'desktopLyric.enable': true }))
      .catch(() => toast(t('setting_lyric_desktop_permission_missing'), 'long'))
  }, [t])

  useEffect(() => {
    if (!visible) return
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') finishPermissionRequest()
    })
    return () => listener.remove()
  }, [finishPermissionRequest, visible])

  useImperativeHandle(ref, () => ({
    setEnabled(enabled) {
      void handleChangeEnableDesktopLyric(enabled)
    },
  }))

  const handleShowModal = () => {
    if (visible) confirmAlertRef.current?.setVisible(true)
    else {
      setVisible(true)
      requestAnimationFrame(() => {
        confirmAlertRef.current?.setVisible(true)
      })
    }
  }
  const handleChangeEnableDesktopLyric = async (isEnable: boolean) => {
    if (isEnable) {
      try {
        await showDesktopLyric()
      } catch (err) {
        handleShowModal()
        return
      }
    } else await hideDesktopLyric()
    updateSetting({ 'desktopLyric.enable': isEnable })
  }

  const handleTipsConfirm = async () => {
    requestingPermission.current = true
    confirmAlertRef.current?.setVisible(false)
    try {
      if (!(await openDesktopLyricOverlayPermissionActivity())) finishPermissionRequest()
    } catch {
      requestingPermission.current = false
      setVisible(false)
      toast(t('setting_lyric_desktop_permission_missing'), 'long')
    }
  }

  return visible ? (
    <ConfirmAlert
      ref={confirmAlertRef}
      onHide={() => {
        if (!requestingPermission.current) setVisible(false)
      }}
      onConfirm={() => void handleTipsConfirm()}
      bgHide={false}
      closeBtn={false}
      cancelText={t('disagree')}
      confirmText={t('agree_go')}
      text={t('setting_lyric_desktop_permission_tip')}
    />
  ) : null
})
