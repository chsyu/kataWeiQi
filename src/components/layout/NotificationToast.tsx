import React from 'react';
import { FaCheck, FaCheckCircle, FaCopy, FaExclamationTriangle, FaInfoCircle, FaTimes } from 'react-icons/fa';
import { copyTextToClipboard } from '../../utils/clipboard';
import { useDocumentFlag } from '../../hooks/useDocumentFlag';
import { useGameStore } from '../../store/gameStore';
import { resolveUiLanguage } from '../../utils/uiText';

export type NotificationToastType = 'info' | 'error' | 'success';

export interface NotificationToastMessage {
  message: string;
  type: NotificationToastType;
  copyText?: string;
  /** The change behind this toast can be taken back from the toast itself. */
  undoable?: boolean;
}

interface NotificationToastProps {
  notification: NotificationToastMessage;
  onClose: () => void;
  commandBarVisible?: boolean;
  placement?: 'default' | 'desktop-dashboard' | 'desktop-header' | 'mobile-panel';
  /** Called as the pointer or focus enters and leaves, to hold the dismissal timer. */
  onHoldChange?: (held: boolean) => void;
  /** Reverts the change the toast is reporting; enables the Undo button. */
  onUndo?: () => void;
}

const notificationMeta = {
  info: {
    Icon: FaInfoCircle,
    labelZh: '提示',
    labelEn: 'Info',
    role: 'status',
    live: 'polite',
  },
  success: {
    Icon: FaCheckCircle,
    labelZh: '成功',
    labelEn: 'Success',
    role: 'status',
    live: 'polite',
  },
  error: {
    Icon: FaExclamationTriangle,
    labelZh: '錯誤',
    labelEn: 'Error',
    role: 'alert',
    live: 'assertive',
  },
} as const;

export function NotificationToast({
  notification,
  onClose,
  commandBarVisible = false,
  placement = 'default',
  onHoldChange,
  onUndo,
}: NotificationToastProps) {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isZh = resolveUiLanguage(appLocale) === 'zh-TW';
  const meta = notificationMeta[notification.type];
  const Icon = meta.Icon;
  const typeLabel = isZh ? meta.labelZh : meta.labelEn;
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
  const canCopy = notification.type === 'error';
  // Tells the install card to step aside while a toast is up (index.css).
  useDocumentFlag('notification-shown', 'true');

  React.useEffect(() => {
    setCopyState('idle');
  }, [notification.copyText, notification.message, notification.type]);

  const handleCopy = async () => {
    setCopyState((await copyTextToClipboard(notification.copyText ?? notification.message)) ? 'copied' : 'failed');
  };

  const copyAriaLabel =
    copyState === 'copied'
      ? (isZh ? '已複製通知內容' : 'Notification copied')
      : copyState === 'failed'
        ? (isZh ? '複製通知失敗' : 'Copy notification failed')
        : (isZh ? '複製通知內容' : 'Copy notification');
  const copyTitle =
    copyState === 'copied'
      ? (isZh ? '已複製' : 'Copied')
      : copyState === 'failed'
        ? (isZh ? '複製失敗' : 'Copy failed')
        : (isZh ? '複製通知內容' : 'Copy notification');

  return (
    <div
      className={[
        'notification-toast-region',
        commandBarVisible ? 'notification-toast-region--below-command-bar' : '',
        placement === 'desktop-dashboard' ? 'notification-toast-region--desktop-dashboard' : '',
        placement === 'desktop-header' ? 'notification-toast-region--desktop-header' : '',
        placement === 'mobile-panel' ? 'notification-toast-region--mobile-panel' : '',
      ].join(' ')}
      data-notification-region="true"
    >
      <div
        className={`notification-toast notification-toast-${notification.type}`}
        role={meta.role}
        aria-live={meta.live}
        aria-atomic="true"
        data-notification="true"
        data-notification-type={notification.type}
        onMouseEnter={() => onHoldChange?.(true)}
        onMouseLeave={() => onHoldChange?.(false)}
        onFocus={() => onHoldChange?.(true)}
        onBlur={() => onHoldChange?.(false)}
      >
        <span className="notification-toast-icon" aria-hidden="true">
          <Icon size={16} />
        </span>
        <span className="notification-toast-message" title={notification.message}>
          <span className="sr-only">{typeLabel}: </span>
          {notification.message}
        </span>
        {notification.undoable && onUndo && (
          <button
            type="button"
            className="notification-toast-undo"
            onClick={onUndo}
            data-notification-undo="true"
          >
            {isZh ? '復原' : 'Undo'}
          </button>
        )}
        {canCopy && (
          <button
            type="button"
            className={['notification-toast-action', copyState === 'copied' ? 'copied' : ''].join(' ')}
            onClick={() => void handleCopy()}
            aria-label={copyAriaLabel}
            title={copyTitle}
            data-notification-copy="true"
          >
            {copyState === 'copied' ? <FaCheck size={13} /> : <FaCopy size={13} />}
          </button>
        )}
        <button
          type="button"
          className="notification-toast-close"
          onClick={onClose}
          aria-label={isZh ? '關閉通知' : 'Dismiss notification'}
          title={isZh ? '關閉通知' : 'Dismiss notification'}
        >
          <FaTimes size={13} />
        </button>
      </div>
    </div>
  );
}
