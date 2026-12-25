import { useEffect } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  Clock,
  FilePlus2,
  FileText,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import type { NotificationItem } from '../types/warranty';
import { useLanguage } from '../i18n';

interface NotificationsModalProps {
  open: boolean;
  items: NotificationItem[];
  onClose: () => void;
  onSelectWarranty: (warrantyId: string) => void;
  onStartClaimForWarranty: (warrantyId: string) => void;
  onOpenClaims: () => void;
  onOpenOffers?: () => void;
  onReviewIncoming?: (warrantyId?: string) => void;
  onSnooze: (notificationId: string) => void;
  onMarkRead: (notificationId: string) => void;
  onMarkAllRead: () => void;
}

export function NotificationsModal({
  open,
  items,
  onClose,
  onSelectWarranty,
  onStartClaimForWarranty,
  onOpenClaims,
  onOpenOffers,
  onReviewIncoming,
  onSnooze,
  onMarkRead,
  onMarkAllRead,
}: NotificationsModalProps) {
  const { t, lang } = useLanguage();
  const isEn = lang === 'en';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const visibleItems = items.filter((item) => !item.isSnoozed);
  const unreadCount = visibleItems.filter((item) => !item.isRead).length;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#09291a]/50 p-4 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notifications-modal-title"
        className="animate-modal-in flex max-h-[85vh] w-full max-w-[540px] flex-col overflow-hidden rounded-2xl border border-[#dcebe2] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#dcebe2] px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 id="notifications-modal-title" className="text-[16px] font-bold text-[#0f5132]">
              {isEn ? 'Alerts & Reminders' : 'التنبيهات والمتابعة'}
            </h2>
            {unreadCount > 0 && (
              <span className="font-mono text-[12px] font-semibold text-[#c84b4b] tabular-nums">
                ({unreadCount} {isEn ? 'new' : 'جديد'})
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="min-h-[36px] rounded-lg px-2.5 text-[12px] font-semibold text-[#198754] hover:bg-[#e8f5ee]"
              >
                {isEn ? 'Mark all read' : 'قراءة الكل'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.nav.close}
              className="grid h-9 w-9 place-items-center rounded-lg text-[#5d786a] hover:bg-[#f4faf6] hover:text-[#0f5132]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {visibleItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <Bell className="mb-3 h-9 w-9 text-[#8aa998]" />
              <p className="text-[14px] font-semibold text-[#0f5132]">
                {isEn ? 'All your warranties are in great shape' : 'كل ضماناتك في وضع ممتاز'}
              </p>
              <p className="mt-1 text-[12px] text-[#5d786a]">
                {isEn
                  ? 'No active reminders right now (or they have been snoozed).'
                  : 'لا توجد تنبيهات نشطة حالياً (أو تم تأجيلها للغد).'}
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {visibleItems.map((item) => {
                const style =
                  item.kind === 'incoming_warranty'
                    ? { bg: 'bg-[#fff4e6]', text: 'text-[#c96f18]', Icon: ShieldCheck }
                    : item.kind === 'warning'
                      ? { bg: 'bg-[#fff4e6]', text: 'text-[#e88b32]', Icon: AlertTriangle }
                      : item.kind === 'expired'
                        ? { bg: 'bg-[#fceeee]', text: 'text-[#c84b4b]', Icon: XCircle }
                      : item.kind === 'return_window'
                        ? { bg: 'bg-[#e8f5ee]', text: 'text-[#198754]', Icon: RefreshCw }
                        : item.kind === 'offer'
                          ? { bg: 'bg-[#e6f5ed]', text: 'text-[#0f5132]', Icon: Megaphone }
                          : { bg: 'bg-[#e8f5ee]', text: 'text-[#0f5132]', Icon: FileText };
                const Icon = style.Icon;
                const isIncoming = item.kind === 'incoming_warranty';

                return (
                  <li
                    key={item.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isIncoming
                        ? 'border-[#e8c38e] bg-[#fffaf2]'
                        : item.isRead
                          ? 'border-[#e8f2ec] bg-[#fafdfb] opacity-80'
                          : 'border-[#dcebe2] bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        if (isIncoming && onReviewIncoming) onReviewIncoming(item.warrantyId);
                        else if (item.kind === 'offer') onOpenOffers?.();
                        else if (item.warrantyId) onSelectWarranty(item.warrantyId);
                        else onOpenClaims();
                      }}
                      className="flex w-full items-start gap-3 text-start"
                    >
                      <span
                        className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${style.bg} ${style.text}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-[13px] font-bold text-[#0f5132]">
                            {item.title}
                          </span>
                          {isIncoming && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0d9] px-2 py-0.5 text-[10px] font-extrabold text-[#a5560e]">
                              <Clock className="h-2.5 w-2.5" />
                              <span>{isEn ? 'Pending Acceptance' : 'بانتظار القبول'}</span>
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-[12px] text-[#3f5c4d]">
                          {item.subtitle}
                        </span>
                      </span>
                    </button>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#eff5f1] pt-2.5">
                      {isIncoming && onReviewIncoming ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onReviewIncoming(item.warrantyId);
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0f5132] px-3.5 text-[12px] font-extrabold text-white hover:bg-[#0b3e26]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[#8fe4b8]" />
                          <span>{isEn ? 'Review & Accept' : 'مراجعة وقبول'}</span>
                        </button>
                      ) : (
                        item.warrantyId && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onStartClaimForWarranty(item.warrantyId!);
                            }}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#198754] px-3 text-[12px] font-semibold text-white hover:bg-[#146c43]"
                          >
                            <FilePlus2 className="h-3.5 w-3.5" />
                            <span>{t.warranties.createClaim}</span>
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={() => onSnooze(item.id)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#dcebe2] bg-white px-3 text-[12px] font-medium text-[#3f5c4d] hover:bg-[#f4faf6]"
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>{isEn ? 'Snooze until tomorrow' : 'تذكيري غداً'}</span>
                      </button>

                      {!item.isRead && (
                        <button
                          type="button"
                          onClick={() => onMarkRead(item.id)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#dcebe2] bg-white px-3 text-[12px] font-medium text-[#0f5132] hover:bg-[#e8f5ee]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isEn ? 'Mark read' : 'تحديد كمقروء'}</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
