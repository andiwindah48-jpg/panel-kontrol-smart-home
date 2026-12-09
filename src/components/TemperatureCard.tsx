import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Send, Thermometer } from 'lucide-react';
import type { ConnectionStatus, TemperatureState } from '../types/mqtt';
import { TemperatureChart } from './TemperatureChart';

interface TemperatureCardProps {
  temperature: TemperatureState;
  connectionStatus: ConnectionStatus;
  onSimulateTemperature: (value: string) => { ok: boolean; error?: string };
}

function formatTimeHHMMSS(date: Date): string {
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).replace(/\./g, ':');
}

export function TemperatureCard({
  temperature,
  connectionStatus,
  onSimulateTemperature,
}: TemperatureCardProps) {
  const [sliderValue, setSliderValue] = useState<number>(28.5);
  const lastSentAtRef = useRef<number>(0);
  const trailingTimerRef = useRef<number | null>(null);

  const isConnected = connectionStatus === 'connected';

  useEffect(() => {
    if (temperature.value !== null && temperature.value >= 15 && temperature.value <= 45) {
      setSliderValue(Number(temperature.value.toFixed(1)));
    }
  }, [temperature.value]);

  useEffect(() => {
    return () => {
      if (trailingTimerRef.current !== null) {
        window.clearTimeout(trailingTimerRef.current);
      }
    };
  }, []);

  const publishValue = (val: number) => {
    if (!isConnected) return;
    onSimulateTemperature(val.toFixed(1));
  };

  const handleSliderChange = (nextVal: number) => {
    setSliderValue(nextVal);
    if (!isConnected) return;

    const now = Date.now();
    if (trailingTimerRef.current !== null) {
      window.clearTimeout(trailingTimerRef.current);
      trailingTimerRef.current = null;
    }

    if (now - lastSentAtRef.current >= 200) {
      lastSentAtRef.current = now;
      publishValue(nextVal);
    } else {
      trailingTimerRef.current = window.setTimeout(() => {
        lastSentAtRef.current = Date.now();
        publishValue(nextVal);
        trailingTimerRef.current = null;
      }, 200);
    }
  };

  const formattedTemp =
    temperature.value !== null ? temperature.value.toFixed(1) : '--';

  const lastUpdatedText = temperature.lastUpdated
    ? `Terakhir diperbarui: ${formatTimeHHMMSS(temperature.lastUpdated)}`
    : 'Menunggu data sensor masuk';

  return (
    <section
      aria-label="Monitoring Suhu Ruangan"
      className="w-full rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-900 tracking-tight">
            Monitoring Suhu Ruangan
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Pembacaan sensor lingkungan secara real-time (QoS 0)
          </p>
        </div>
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700"
          aria-hidden="true"
        >
          <Thermometer className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-6 flex items-baseline gap-2">
        <span
          data-testid="temperature-value"
          className="font-mono text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 tabular-nums"
        >
          {formattedTemp}
        </span>
        <span className="font-display text-2xl sm:text-3xl font-medium text-slate-500">
          °C
        </span>
      </div>

      {temperature.invalidPayloadNotice && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
          <span>{temperature.invalidPayloadNotice}</span>
        </div>
      )}

      <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
        <span className="font-mono text-slate-600 break-all">
          Topik: {temperature.topic}
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className="font-mono tabular-nums">{lastUpdatedText}</span>
      </div>

      {/* Real-Time Temperature Trend Chart */}
      <TemperatureChart history={temperature.history} />

      {/* Temperature Simulation Slider */}
      <div className="mt-5 pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor="temperature-sim-slider"
            className="text-xs font-semibold text-slate-700"
          >
            Simulasi Pengiriman Suhu
          </label>
          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
            {sliderValue.toFixed(1)} °C
          </span>
        </div>

        <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1">
            <input
              id="temperature-sim-slider"
              type="range"
              min={15}
              max={45}
              step={0.1}
              value={sliderValue}
              disabled={!isConnected}
              onChange={(e) => handleSliderChange(parseFloat(e.target.value))}
              aria-label="Slider simulasi suhu ruangan dalam derajat Celsius"
              className="w-full h-2 rounded-lg appearance-none bg-slate-200 accent-slate-900 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
            />
            <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>15.0 °C</span>
              <span>30.0 °C</span>
              <span>45.0 °C</span>
            </div>
          </div>

          <button
            type="button"
            disabled={!isConnected}
            onClick={() => publishValue(sliderValue)}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 hover:border-slate-400 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kirim Suhu</span>
          </button>
        </div>
      </div>
    </section>
  );
}
