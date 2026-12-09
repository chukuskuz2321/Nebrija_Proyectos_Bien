import React, { useEffect, useState } from 'react';
import {
  X,
  History,
  Upload,
  Trash2,
  Link2,
  CheckCircle2,
  PlusSquare,
  Bell,
  Clock,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ActivityLogItem, ActivityActionKind } from '../types';
import { formatRelativeTimeEs } from '../utils/relativeTime';

interface ActivityLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  projectName: string;
  activities: ActivityLogItem[];
}

function getActivityMeta(kind?: ActivityActionKind, actionText = '') {
  const lower = actionText.toLowerCase();
  if (kind === 'file_upload' || lower.includes('subi')) {
    return {
      icon: Upload,
      colorClass: 'text-[#C6613F] border-[#D97757]/30 bg-[#FBEAE4]',
    };
  }
  if (kind === 'file_delete' || kind === 'task_delete' || lower.includes('borr') || lower.includes('elimin')) {
    return {
      icon: Trash2,
      colorClass: 'text-[#B91C1C] border-red-200 bg-red-50',
    };
  }
  if (kind === 'google_link' || lower.includes('google') || lower.includes('enlaz')) {
    return {
      icon: Link2,
      colorClass: 'text-[#C6613F] border-[#D97757]/30 bg-[#FBEAE4]',
    };
  }
  if (kind === 'task_complete' || lower.includes('complet')) {
    return {
      icon: CheckCircle2,
      colorClass: 'text-[#2E6F40] border-emerald-200 bg-emerald-50',
    };
  }
  if (kind === 'task_create' || lower.includes('tarea')) {
    return {
      icon: PlusSquare,
      colorClass: 'text-[#C6613F] border-[#D97757]/30 bg-[#FBEAE4]',
    };
  }
  if (kind === 'notice_create' || lower.includes('tablón') || lower.includes('aviso')) {
    return {
      icon: Bell,
      colorClass: 'text-amber-700 border-amber-200 bg-amber-50',
    };
  }
  return {
    icon: Clock,
    colorClass: 'text-[#5E5D59] border-[#E6E4DD] bg-[#FAF9F5]',
  };
}

export const ActivityLogDrawer: React.FC<ActivityLogDrawerProps> = ({
  isOpen,
  onClose,
  projectName,
  activities,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const sorted = [...activities]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 30);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#141413]/40"
            aria-hidden="true"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 340 }}
            role="dialog"
            aria-label="Historial de cambios del proyecto"
            className="relative z-10 w-full sm:w-[400px] max-w-full h-full bg-[#FAF9F5] border-l border-[#E6E4DD] flex flex-col shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-[#E6E4DD] flex items-center justify-between gap-3 bg-white">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C6613F] block">
                  Historial reciente del equipo
                </span>
                <h3 className="font-display font-bold text-base text-[#141413] truncate mt-0.5">
                  {projectName}
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar historial"
                className="h-8 w-8 rounded-lg border border-[#DEDAD0] bg-[#FAF9F5] hover:border-[#141413] text-[#5E5D59] hover:text-[#141413] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {sorted.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12 px-4 space-y-3">
                  <div className="w-12 h-12 rounded-xl border border-[#E6E4DD] bg-white flex items-center justify-center text-[#87867F]">
                    <History className="w-5 h-5" />
                  </div>
                  <p className="font-display text-base font-bold text-[#141413]">
                    Todavía no hay cambios registrados
                  </p>
                  <p className="text-xs text-[#5E5D59] leading-relaxed max-w-xs">
                    Aquí aparecerá automáticamente quién ha subido archivos, creado carpetas o completado tareas.
                  </p>
                </div>
              ) : (
                <ol className="relative border-l border-[#DEDAD0] ml-3.5 space-y-4">
                  {sorted.map((item) => {
                    const meta = getActivityMeta(item.kind, item.action);
                    const Icon = meta.icon;
                    const rel = formatRelativeTimeEs(item.createdAt, nowMs);
                    return (
                      <li key={item.id} className="pl-5 relative">
                        <span
                          className={`absolute -left-[13px] top-0.5 w-6 h-6 rounded-md border flex items-center justify-center ${meta.colorClass}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <div className="rounded-xl border border-[#E6E4DD] bg-white px-3.5 py-2.5 space-y-1 shadow-xs">
                          <p className="text-xs text-[#141413] leading-relaxed break-words">
                            <span className="font-semibold text-[#141413]">{item.actorUsername}</span>{' '}
                            <span className="text-[#5E5D59]">{item.action}</span>{' '}
                            <span className="font-mono text-[11px] font-medium text-[#C6613F]">
                              {item.targetName}
                            </span>
                            <span className="text-[#87867F]"> · </span>
                            <span className="font-mono text-[11px] text-[#87867F] tabular-nums whitespace-nowrap">
                              {rel}
                            </span>
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            <div className="px-5 py-3 border-t border-[#E6E4DD] bg-white flex items-center justify-between font-mono text-[11px] text-[#87867F] tabular-nums">
              <span>Sincronizado en tiempo real</span>
              <span>{sorted.length} eventos</span>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
