import { FormEvent, useState } from 'react';
import { Check, Copy, RotateCcw, Send, X } from 'lucide-react';
import { DEFAULT_TOPIC_PREFIX, sanitizePrefix } from '../hooks/useMqttSmartHome';
import type { ConnectionStatus, MqttTopics } from '../types/mqtt';

interface TopicSettingsPanelProps {
  isOpen: boolean;
  topics: MqttTopics;
  connectionStatus: ConnectionStatus;
  onClose: () => void;
  onUpdatePrefix: (prefix: string) => boolean;
  onResetPrefix: () => void;
  onPublishTestTemp: (value: string) => { ok: boolean; error?: string };
}

export function TopicSettingsPanel({
  isOpen,
  topics,
  connectionStatus,
  onClose,
  onUpdatePrefix,
  onResetPrefix,
  onPublishTestTemp,
}: TopicSettingsPanelProps) {
  const [prefixInput, setPrefixInput] = useState(topics.prefix);
  const [prefixError, setPrefixError] = useState<string | null>(null);
  const [prefixSaved, setPrefixSaved] = useState(false);

  const [testTempInput, setTestTempInput] = useState('28.5');
  const [testTempStatus, setTestTempStatus] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  if (!isOpen) return null;

  const previewPrefix = sanitizePrefix(prefixInput) || DEFAULT_TOPIC_PREFIX;
  const mosquittoSample = `mosquitto_pub -h broker.hivemq.com -t "${topics.suhu}" -m "29.4" -r`;

  const handlePrefixSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizePrefix(prefixInput);
    if (!cleaned) {
      setPrefixError('Prefix topik tidak boleh kosong.');
      return;
    }
    setPrefixError(null);
    const updated = onUpdatePrefix(cleaned);
    if (updated) {
      setPrefixInput(cleaned);
      setPrefixSaved(true);
      window.setTimeout(() => setPrefixSaved(false), 2000);
    }
  };

  const handleReset = () => {
    onResetPrefix();
    setPrefixInput(DEFAULT_TOPIC_PREFIX);
    setPrefixError(null);
  };

  const handleSendTestTemp = (e: FormEvent) => {
    e.preventDefault();
    const res = onPublishTestTemp(testTempInput);
    if (!res.ok) {
      setTestTempStatus(res.error ?? 'Gagal mengirim pesan uji.');
      return;
    }
    setTestTempStatus(`Terkirim "${testTempInput}" ke ${topics.suhu}`);
    window.setTimeout(() => setTestTempStatus(null), 2500);
  };

  const handleCopyCmd = async () => {
    try {
      await navigator.clipboard.writeText(mosquittoSample);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section
      aria-label="Konfigurasi Topik dan Uji Broker"
      className="w-full rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Konfigurasi Topik &amp; Uji Broker
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Ubah namespace topik MQTT atau kirim payload uji langsung ke broker.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup panel pengaturan"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-5 space-y-6">
        {/* Topic Namespace Config */}
        <form onSubmit={handlePrefixSubmit} className="space-y-3">
          <label
            htmlFor="mqtt-prefix-input"
            className="block text-sm font-medium text-slate-800"
          >
            Prefix Topik MQTT
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="mqtt-prefix-input"
              type="text"
              value={prefixInput}
              onChange={(e) => setPrefixInput(e.target.value)}
              placeholder={DEFAULT_TOPIC_PREFIX}
              className="flex-1 min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {prefixSaved ? 'Tersimpan' : 'Terapkan Prefix'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                title="Kembalikan ke prefix bawaan"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Default</span>
              </button>
            </div>
          </div>

          {prefixError && (
            <p className="text-xs text-red-600">{prefixError}</p>
          )}

          <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 font-mono space-y-1">
            <div>Lampu 1: {previewPrefix}/lampu1 (QoS 1 · Retain)</div>
            <div>Lampu 2: {previewPrefix}/lampu2 (QoS 1 · Retain)</div>
            <div>Suhu: {previewPrefix}/suhu (QoS 0)</div>
          </div>
        </form>

        {/* Publish Test Temperature Payload */}
        <div className="pt-5 border-t border-slate-100">
          <form onSubmit={handleSendTestTemp} className="space-y-3">
            <label
              htmlFor="mqtt-test-temp"
              className="block text-sm font-medium text-slate-800"
            >
              Simulasi Sensor Suhu via Broker
            </label>
            <p className="text-xs text-slate-500">
              Mempublikasikan nilai langsung ke topik{' '}
              <span className="font-mono text-slate-700">{topics.suhu}</span>{' '}
              melalui broker HiveMQ untuk menguji pembacaan real-time.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="mqtt-test-temp"
                type="text"
                value={testTempInput}
                onChange={(e) => setTestTempInput(e.target.value)}
                placeholder="29.4"
                className="flex-1 min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
              <button
                type="submit"
                disabled={connectionStatus !== 'connected'}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kirim Suhu</span>
              </button>
            </div>
            {testTempStatus && (
              <p className="text-xs font-mono text-emerald-700">{testTempStatus}</p>
            )}
          </form>

          <div className="mt-4">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
              <span>Contoh perintah CLI (mosquitto_pub):</span>
              <button
                type="button"
                onClick={handleCopyCmd}
                className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium cursor-pointer"
              >
                {copiedCmd ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Salin</span>
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-slate-900 px-3.5 py-2.5 font-mono text-xs text-slate-100">
              {mosquittoSample}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
