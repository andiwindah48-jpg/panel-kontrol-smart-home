import { Loader2, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import type { ConnectionStatus } from '../types/mqtt';

interface ConnectionBannerProps {
  status: ConnectionStatus;
  brokerUrl: string;
  errorMessage: string | null;
  actionFeedback: string | null;
  onReconnect: () => void;
}

export function ConnectionBanner({
  status,
  brokerUrl,
  errorMessage,
  actionFeedback,
  onReconnect,
}: ConnectionBannerProps) {
  const statusConfig = {
    connecting: {
      label: 'Menghubungkan',
      description: 'Menyambungkan ke broker MQTT melalui WebSocket Secure...',
      containerClass: 'bg-amber-50 border-amber-200 text-amber-950',
      badgeClass: 'text-amber-700',
      dotClass: 'bg-amber-500 animate-pulse',
      Icon: Loader2,
      iconSpin: true,
    },
    connected: {
      label: 'Terhubung',
      description: 'Sinkronisasi real-time aktif dengan broker publik.',
      containerClass: 'bg-emerald-50 border-emerald-200 text-emerald-950',
      badgeClass: 'text-emerald-700',
      dotClass: 'bg-emerald-600',
      Icon: Wifi,
      iconSpin: false,
    },
    disconnected: {
      label: 'Terputus / Error',
      description: errorMessage ?? 'Koneksi terputus. Mencoba menghubungkan ulang setiap 3 detik.',
      containerClass: 'bg-red-50 border-red-200 text-red-950',
      badgeClass: 'text-red-700',
      dotClass: 'bg-red-600',
      Icon: WifiOff,
      iconSpin: false,
    },
  }[status];

  const { Icon } = statusConfig;

  return (
    <section
      aria-live="polite"
      className={`w-full rounded-xl border px-4 py-3.5 sm:px-5 transition-colors duration-150 ${statusConfig.containerClass}`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 sm:items-center min-w-0">
          <div className={`mt-0.5 sm:mt-0 shrink-0 ${statusConfig.badgeClass}`}>
            <Icon
              className={`h-5 w-5 ${statusConfig.iconSpin ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${statusConfig.dotClass}`}
                  aria-hidden="true"
                />
                <span>Status Broker: {statusConfig.label}</span>
              </span>
              <span className="hidden sm:inline text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-xs opacity-80 truncate max-w-full">
                {brokerUrl}
              </span>
            </div>
            <p className="mt-0.5 text-xs opacity-85 leading-relaxed">
              {actionFeedback || statusConfig.description}
            </p>
          </div>
        </div>

        {status === 'disconnected' && (
          <button
            type="button"
            onClick={onReconnect}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg border border-red-300 bg-white text-xs font-semibold text-red-700 hover:bg-red-100/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hubungkan Ulang</span>
          </button>
        )}
      </div>
    </section>
  );
}
