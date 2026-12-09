import React, { useState } from 'react';
import {
  Bell,
  X,
  Check,
  CheckCheck,
  CheckSquare,
  AtSign,
  Clock,
  UserPlus,
  ArrowRight,
} from 'lucide-react';
import {
  ProjectInvitation,
  InAppNotificationItem,
} from '../types';
import { formatRelativeTimeEs } from '../utils/relativeTime';

interface NotificationsBellPanelProps {
  isOpen: boolean;
  onClose: () => void;
  invitations: ProjectInvitation[];
  activityNotifications: InAppNotificationItem[];
  onRespondInvitation: (invitation: ProjectInvitation, decision: 'accepted' | 'declined') => void;
  onClickActivityNotification: (item: InAppNotificationItem) => void;
  onMarkAllRead: () => void;
}

type NotificationTab = 'all' | 'invitations' | 'activity';

export const NotificationsBellPanel: React.FC<NotificationsBellPanelProps> = ({
  isOpen,
  onClose,
  invitations,
  activityNotifications,
  onRespondInvitation,
  onClickActivityNotification,
  onMarkAllRead,
}) => {
  const [tab, setTab] = useState<NotificationTab>('all');

  if (!isOpen) return null;

  const pendingInvCount = invitations.filter((i) => i.status === 'pending').length;
  const unreadActivityCount = activityNotifications.filter((n) => !n.read).length;
  const totalUnread = pendingInvCount + unreadActivityCount;

  const renderActivityIcon = (kind: InAppNotificationItem['kind']) => {
    if (kind === 'task_assigned') {
      return (
        <div className="w-8 h-8 rounded-lg border border-[#D97757]/30 bg-[#FBEAE4] flex items-center justify-center text-[#C6613F] shrink-0">
          <CheckSquare className="w-4 h-4" />
        </div>
      );
    }
    if (kind === 'mention') {
      return (
        <div className="w-8 h-8 rounded-lg border border-[#D97757]/30 bg-[#FBEAE4] flex items-center justify-center text-[#C6613F] shrink-0">
          <AtSign className="w-4 h-4" />
        </div>
      );
    }
    return (
      <div className="w-8 h-8 rounded-lg border border-amber-300 bg-amber-50 flex items-center justify-center text-amber-700 shrink-0">
        <Clock className="w-4 h-4" />
      </div>
    );
  };

  const showInvitations = tab === 'all' || tab === 'invitations';
  const showActivity = tab === 'all' || tab === 'activity';

  const hasVisibleItems =
    (showInvitations && invitations.length > 0) ||
    (showActivity && activityNotifications.length > 0);

  return (
    <div className="absolute right-0 top-full mt-2 z-50 w-[calc(100vw-2rem)] sm:w-[410px] max-w-[420px] rounded-2xl border border-[#DEDAD0] bg-white shadow-xl overflow-hidden">
      {/* Top Header */}
      <div className="px-4 py-3.5 border-b border-[#E6E4DD] bg-[#FAF9F5] flex items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C6613F] block">
            Notificaciones
          </span>
          <h3 className="font-display font-bold text-sm text-[#141413] tabular-nums">
            {totalUnread > 0 ? `${totalUnread} pendientes` : 'Todo al día'}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          {unreadActivityCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="h-7 px-2.5 rounded-lg border border-[#DEDAD0] bg-white hover:border-[#D97757] text-[11px] font-medium text-[#5E5D59] hover:text-[#141413] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <CheckCheck className="w-3.5 h-3.5 text-[#2E6F40]" />
              <span>Marcar leídas</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar notificaciones"
            className="p-1.5 rounded-lg text-[#87867F] hover:bg-[#EFECE6] hover:text-[#141413] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Unified Tabs */}
      <div className="grid grid-cols-3 divide-x divide-[#E6E4DD] border-b border-[#E6E4DD] bg-[#FAF9F5]">
        {(
          [
            { id: 'all', label: 'Todas', count: totalUnread },
            { id: 'invitations', label: 'Invitaciones', count: pendingInvCount },
            { id: 'activity', label: 'Actividad', count: unreadActivityCount },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`py-2.5 px-2 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-white text-[#141413] font-semibold border-b-2 border-[#D97757]'
                  : 'text-[#5E5D59] hover:text-[#141413] hover:bg-[#F3F1EC]'
              }`}
            >
              <span>{t.label}</span>
              {t.count > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                    active ? 'bg-[#D97757] text-white' : 'bg-[#FBEAE4] text-[#C6613F]'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Feed */}
      <div className="max-h-[420px] overflow-y-auto divide-y divide-[#EFECE6]">
        {!hasVisibleItems ? (
          <div className="p-7 text-center space-y-2">
            <Bell className="w-6 h-6 text-[#87867F] mx-auto" />
            <p className="text-xs font-semibold text-[#141413]">
              No tienes notificaciones pendientes
            </p>
            <p className="text-xs text-[#5E5D59] leading-relaxed">
              Aquí verás las invitaciones a proyectos, tareas nuevas asignadas a ti o al grupo, y avisos importantes.
            </p>
          </div>
        ) : (
          <>
            {showInvitations &&
              invitations.map((inv) => (
                <div key={`inv_${inv.id}`} className="p-4 space-y-3 bg-white">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg border border-emerald-200 bg-emerald-50 flex items-center justify-center text-[#2E6F40] shrink-0">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#141413] leading-snug">
                        <strong className="font-mono text-[#C6613F]">@{inv.fromUsername}</strong>{' '}
                        te ha invitado al proyecto{' '}
                        <strong className="text-[#141413]">«{inv.projectName}»</strong>
                      </p>
                      <p className="font-mono text-[11px] text-[#87867F] mt-0.5 tabular-nums">
                        {inv.projectSubject || 'Informática'} · {formatRelativeTimeEs(inv.createdAt)}
                      </p>
                    </div>
                    {inv.status !== 'pending' && (
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase border shrink-0 ${
                          inv.status === 'accepted'
                            ? 'border-emerald-200 bg-emerald-50 text-[#2E6F40]'
                            : 'border-[#E6E4DD] bg-[#FAF9F5] text-[#87867F]'
                        }`}
                      >
                        {inv.status === 'accepted' ? 'Aceptada' : 'Rechazada'}
                      </span>
                    )}
                  </div>

                  {inv.status === 'pending' && (
                    <div className="flex items-center gap-2 pl-10">
                      <button
                        type="button"
                        onClick={() => {
                          onRespondInvitation(inv, 'accepted');
                          onClose();
                        }}
                        className="flex-1 h-8 rounded-lg bg-[#D97757] hover:bg-[#C6613F] text-white font-semibold text-xs inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Unirme al proyecto</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondInvitation(inv, 'declined')}
                        className="h-8 px-3 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-red-300 text-[#5E5D59] hover:text-[#B91C1C] text-xs font-medium cursor-pointer transition-colors"
                      >
                        Rechazar
                      </button>
                    </div>
                  )}
                </div>
              ))}

            {showActivity &&
              activityNotifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onClickActivityNotification(item);
                    onClose();
                  }}
                  className={`w-full text-left p-4 flex items-start gap-3 transition-colors cursor-pointer ${
                    item.read
                      ? 'bg-white hover:bg-[#FAF9F5]'
                      : 'bg-[#FBEAE4]/40 hover:bg-[#FBEAE4]/70'
                  }`}
                >
                  {renderActivityIcon(item.kind)}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#141413] truncate">
                        {item.title}
                      </span>
                      {!item.read && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#D97757] shrink-0"
                          aria-label="Sin leer"
                        />
                      )}
                    </div>
                    <p className="text-xs text-[#5E5D59] leading-snug line-clamp-2">
                      {item.message}
                    </p>
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#87867F] pt-0.5 tabular-nums">
                      <span className="truncate text-[#C6613F]">{item.projectName}</span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <span>{formatRelativeTimeEs(item.createdAt)}</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </button>
              ))}
          </>
        )}
      </div>
    </div>
  );
};
