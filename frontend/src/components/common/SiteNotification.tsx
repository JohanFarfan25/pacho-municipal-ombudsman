import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { apiClient } from '../../api/client';
import { Info, AlertTriangle, XCircle, X } from 'lucide-react';

type NotificationType = 'info' | 'alert' | 'error';
type NotificationSize = 'small' | 'medium' | 'large';
type Phase = 'enter' | 'visible' | 'leave';

interface SiteNotificationData {
  id: number;
  title: string | null;
  message: string;
  type: NotificationType;
  size: NotificationSize;
  image_url: string | null;
  updated_at: string;
}

const TYPE_META: Record<NotificationType, { icon: typeof Info; header: string; iconBg: string; iconFg: string; button: string }> = {
  info: {
    icon: Info,
    header: 'bg-gradient-to-br from-pacho-blue/15 to-pacho-blue/[0.03]',
    iconBg: 'bg-pacho-blue',
    iconFg: 'text-white',
    button: 'bg-pacho-blue hover:bg-pacho-blue/90',
  },
  alert: {
    icon: AlertTriangle,
    header: 'bg-gradient-to-br from-pacho-orange/15 to-pacho-orange/[0.03]',
    iconBg: 'bg-pacho-orange',
    iconFg: 'text-white',
    button: 'bg-pacho-orange hover:bg-pacho-orange/90',
  },
  error: {
    icon: XCircle,
    header: 'bg-gradient-to-br from-red-500/15 to-red-500/[0.03]',
    iconBg: 'bg-red-600',
    iconFg: 'text-white',
    button: 'bg-red-600 hover:bg-red-700',
  },
};

const SIZE_CLASSES: Record<NotificationSize, string> = {
  small: 'max-w-sm',
  medium: 'max-w-lg',
  large: 'max-w-2xl',
};

const TRANSITION_MS = 200;

/**
 * Avisos modales configurables desde Admin > Notificaciones. Se monta una
 * sola vez en el layout público (ver AppRoutes.tsx) para revisar las
 * notificaciones activas en cada navegación sin que cada página lo integre
 * por separado — la misma lección del bug de Documentos.
 *
 * El cierre es solo para la vista actual: la notificación vuelve a
 * aparecer cada vez que se navega de nuevo a la página configurada (no se
 * recuerda como "ya vista" entre visitas), tal como se pidió.
 */
export const SiteNotification: React.FC = () => {
  const location = useLocation();
  const [queue, setQueue] = useState<SiteNotificationData[]>([]);
  const [displayed, setDisplayed] = useState<SiteNotificationData | null>(null);
  const [phase, setPhase] = useState<Phase>('enter');
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    apiClient.get('/public/notifications/active', { params: { path: location.pathname } })
      .then(res => setQueue(res.data.data ?? []))
      .catch(() => setQueue([]));
  }, [location.pathname]);

  // La próxima notificación de la cola solo entra en escena cuando la
  // anterior ya terminó su transición de cierre (displayed queda en null).
  // Se ajusta durante el render en vez de en un efecto.
  if (!displayed && queue.length > 0) {
    setDisplayed(queue[0]);
    setPhase('enter');
  }

  useEffect(() => {
    if (phase !== 'enter') return;
    const frame = requestAnimationFrame(() => setPhase('visible'));
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  const dismiss = useCallback(() => {
    if (!displayed || phase === 'leave') return;
    setPhase('leave');
    leaveTimer.current = setTimeout(() => {
      setQueue(q => q.slice(1));
      setDisplayed(null);
    }, TRANSITION_MS);
  }, [displayed, phase]);

  useEffect(() => () => { if (leaveTimer.current) clearTimeout(leaveTimer.current); }, []);

  useEffect(() => {
    if (!displayed) return;
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [displayed, dismiss]);

  if (!displayed) return null;

  const meta = TYPE_META[displayed.type];
  const Icon = meta.icon;
  const shown = phase === 'visible';

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 transition-opacity motion-reduce:transition-none ${
        shown ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ transitionDuration: `${TRANSITION_MS}ms` }}
      role="dialog"
      aria-modal="true"
      aria-label={displayed.title ?? 'Notificación'}
      onClick={dismiss}
    >
      <div
        className={`bg-white rounded-2xl shadow-2xl w-full ${SIZE_CLASSES[displayed.size]} overflow-hidden transition-all motion-reduce:transition-none motion-reduce:transform-none ${
          shown ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-3'
        }`}
        style={{ transitionDuration: `${TRANSITION_MS}ms` }}
        onClick={e => e.stopPropagation()}
      >
        <div className="relative">
          {displayed.image_url ? (
            <img src={displayed.image_url} alt="" className="block w-full h-auto max-h-[60vh] object-contain bg-paper-alt" />
          ) : (
            <div className={`h-24 ${meta.header}`} />
          )}

          <button
            type="button"
            onClick={dismiss}
            aria-label="Cerrar notificación"
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 text-pacho-navy/60 hover:text-pacho-navy hover:bg-white flex items-center justify-center shadow-sm transition-colors"
          >
            <X size={16} />
          </button>

          {!displayed.image_url && (
            <div className={`absolute left-6 -bottom-7 w-14 h-14 rounded-full ${meta.iconBg} ${meta.iconFg} flex items-center justify-center shadow-md ring-4 ring-white`}>
              <Icon size={26} aria-hidden="true" />
            </div>
          )}
        </div>

        <div className={`p-6 ${displayed.image_url ? '' : 'pt-11'}`}>
          {displayed.image_url && (
            <div className={`inline-flex w-9 h-9 rounded-full ${meta.iconBg} ${meta.iconFg} items-center justify-center mb-3`}>
              <Icon size={18} aria-hidden="true" />
            </div>
          )}

          {displayed.title && (
            <h2 className="font-display text-xl font-semibold text-pacho-navy mb-2 leading-snug">{displayed.title}</h2>
          )}
          <p className="text-sm text-pacho-navy/70 leading-relaxed whitespace-pre-line">{displayed.message}</p>

          <button
            type="button"
            onClick={dismiss}
            className={`mt-5 w-full sm:w-auto px-5 py-2.5 rounded-lg text-white text-sm font-semibold transition-colors ${meta.button}`}
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};