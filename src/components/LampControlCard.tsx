import { Lightbulb, Loader2, Power } from 'lucide-react';
import type { ConnectionStatus, LampDeviceState, LampPowerState } from '../types/mqtt';

interface LampControlCardProps {
  device: LampDeviceState;
  connectionStatus: ConnectionStatus;
  onCommand: (command: LampPowerState) => void;
}

function formatTimeHHMMSS(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).replace(/\./g, ':');
}

export function LampControlCard({
  device,
  connectionStatus,
  onCommand,
}: LampControlCardProps) {
  const isConnected = connectionStatus === 'connected';
  const isOn = device.status === 'ON';
  const isOff = device.status === 'OFF';
  const isPending = device.pendingCommand !== null;

  const statusText = isOn ? 'ON' : isOff ? 'OFF' : 'Menunggu';
  const statusStyles = isOn
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : isOff
      ? 'bg-slate-100 text-slate-600 border-slate-200'
      : 'bg-amber-50 text-amber-700 border-amber-200';

  return (
    <section
      aria-label={`Kontrol ${device.label}`}
      className="w-full rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        {/* Left Side: Device Info + Status Indicator */}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 ${
                isOn
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
              }`}
              aria-hidden="true"
            >
              <Lightbulb className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base sm:text-lg font-semibold text-slate-900 tracking-tight">
                  {device.label}
                </h2>
                <span
                  data-testid={`${device.id}-status`}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold tracking-wide whitespace-nowrap ${statusStyles}`}
                >
                  <Power className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{statusText}</span>
                </span>
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                <span className="font-mono break-all">{device.topic}</span>
                {device.lastUpdated && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-mono tabular-nums">
                      Sinkron: {formatTimeHHMMSS(device.lastUpdated)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Side-by-side ON and OFF Buttons */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={!isConnected || isPending}
            onClick={() => onCommand('ON')}
            aria-pressed={isOn}
            className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 min-h-[44px] min-w-[84px] px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
              isOn
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border border-slate-300 bg-white text-slate-800 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800'
            }`}
          >
            {device.pendingCommand === 'ON' && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>ON</span>
          </button>

          <button
            type="button"
            disabled={!isConnected || isPending}
            onClick={() => onCommand('OFF')}
            aria-pressed={isOff}
            className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 min-h-[44px] min-w-[84px] px-5 py-2.5 rounded-lg text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
              isOff
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
            }`}
          >
            {device.pendingCommand === 'OFF' && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>OFF</span>
          </button>
        </div>
      </div>
    </section>
  );
}
