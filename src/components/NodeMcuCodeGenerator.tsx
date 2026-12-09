import { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, Eye, EyeOff } from 'lucide-react';
import type { MqttTopics } from '../types/mqtt';
import { NodeMcuWiringDiagram } from './NodeMcuWiringDiagram';

interface NodeMcuCodeGeneratorProps {
  topics: MqttTopics;
}

type SensorMode = 'simulasi' | 'dht11' | 'dht22';
type RelayLogic = 'active_high' | 'active_low';

const NODEMCU_PINS = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'] as const;

function escapeCString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function NodeMcuCodeGenerator({ topics }: NodeMcuCodeGeneratorProps) {
  const [ssid, setSsid] = useState('kelas charlie');
  const [password, setPassword] = useState('12345678');
  const [showPassword, setShowPassword] = useState(false);

  const [lamp1Pin, setLamp1Pin] = useState<string>('D1');
  const [lamp2Pin, setLamp2Pin] = useState<string>('D2');
  const [sensorPin, setSensorPin] = useState<string>('D5');
  const [sensorMode, setSensorMode] = useState<SensorMode>('dht11');
  const [relayLogic, setRelayLogic] = useState<RelayLogic>('active_high');
  const [publishIntervalSec, setPublishIntervalSec] = useState<number>(5);

  const [copied, setCopied] = useState(false);

  const generatedCode = useMemo(() => {
    const safeSsid = escapeCString(ssid);
    const safePass = escapeCString(password);
    const safeTopicLampu1 = escapeCString(topics.lampu1);
    const safeTopicLampu2 = escapeCString(topics.lampu2);
    const safeTopicSuhu = escapeCString(topics.suhu);
    const intervalMs = Math.max(1, Math.min(3600, publishIntervalSec || 5)) * 1000;

    const onLevel = relayLogic === 'active_high' ? 'HIGH' : 'LOW';
    const offLevel = relayLogic === 'active_high' ? 'LOW' : 'HIGH';

    const usesDht = sensorMode === 'dht11' || sensorMode === 'dht22';
    const dhtTypeMacro = sensorMode === 'dht22' ? 'DHT22' : 'DHT11';

    const dhtHeader = usesDht
      ? `#include <DHT.h>

#define PIN_SENSOR ${sensorPin}
#define DHT_TYPE ${dhtTypeMacro}
DHT dht(PIN_SENSOR, DHT_TYPE);
`
      : '';

    const dhtSetup = usesDht ? `  dht.begin();\n` : '';

    const readTempSnippet = usesDht
      ? `    float suhu = dht.readTemperature();
    if (isnan(suhu)) {
      Serial.println("Gagal membaca sensor ${dhtTypeMacro}");
      return;
    }`
      : `    // Simulasi suhu ruangan (26.0 - 31.0 C) tanpa sensor fisik
    float suhu = 27.5 + (random(-15, 35) / 10.0);`;

    return `#include <ESP8266WiFi.h>
#include <PubSubClient.h>
${dhtHeader}
// Konfigurasi Wi-Fi Access Point
const char* WIFI_SSID = "${safeSsid}";
const char* WIFI_PASS = "${safePass}";

// Konfigurasi Broker MQTT
const char* MQTT_BROKER = "broker.hivemq.com";
const int MQTT_PORT = 1883;

// Topik MQTT (sinkron dengan Dashboard Web)
const char* TOPIC_LAMPU1 = "${safeTopicLampu1}";
const char* TOPIC_LAMPU2 = "${safeTopicLampu2}";
const char* TOPIC_SUHU   = "${safeTopicSuhu}";

// Konfigurasi Pin NodeMCU ESP8266
#define PIN_LAMPU1 ${lamp1Pin}
#define PIN_LAMPU2 ${lamp2Pin}

const int LEVEL_ON  = ${onLevel};
const int LEVEL_OFF = ${offLevel};
const unsigned long INTERVAL_SUHU_MS = ${intervalMs};

WiFiClient espClient;
PubSubClient client(espClient);
unsigned long lastTempSent = 0;

void setupWifi() {
  delay(10);
  Serial.println();
  Serial.print("Menghubungkan ke Wi-Fi: ");
  Serial.println(WIFI_SSID);

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.print("Wi-Fi Terhubung! IP: ");
  Serial.println(WiFi.localIP());
}

void mqttCallback(char* topic, byte* payload, unsigned int length) {
  String message;
  for (unsigned int i = 0; i < length; i++) {
    message += (char)payload[i];
  }
  message.trim();
  message.toUpperCase();

  String topicStr = String(topic);
  Serial.print("Pesan masuk [");
  Serial.print(topicStr);
  Serial.print("]: ");
  Serial.println(message);

  if (topicStr == TOPIC_LAMPU1) {
    if (message == "ON") {
      digitalWrite(PIN_LAMPU1, LEVEL_ON);
    } else if (message == "OFF") {
      digitalWrite(PIN_LAMPU1, LEVEL_OFF);
    }
  } else if (topicStr == TOPIC_LAMPU2) {
    if (message == "ON") {
      digitalWrite(PIN_LAMPU2, LEVEL_ON);
    } else if (message == "OFF") {
      digitalWrite(PIN_LAMPU2, LEVEL_OFF);
    }
  }
}

void reconnectMqtt() {
  while (!client.connected()) {
    Serial.print("Menghubungkan ke broker MQTT...");
    String clientId = "NodeMCU_" + String(ESP.getChipId(), HEX);

    if (client.connect(clientId.c_str())) {
      Serial.println("Terhubung!");
      client.subscribe(TOPIC_LAMPU1, 1);
      client.subscribe(TOPIC_LAMPU2, 1);
    } else {
      Serial.print("Gagal, rc=");
      Serial.print(client.state());
      Serial.println(" coba lagi dalam 3 detik...");
      delay(3000);
    }
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LAMPU1, OUTPUT);
  pinMode(PIN_LAMPU2, OUTPUT);
  digitalWrite(PIN_LAMPU1, LEVEL_OFF);
  digitalWrite(PIN_LAMPU2, LEVEL_OFF);

${dhtSetup}  setupWifi();
  client.setServer(MQTT_BROKER, MQTT_PORT);
  client.setCallback(mqttCallback);
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    setupWifi();
  }

  if (!client.connected()) {
    reconnectMqtt();
  }
  client.loop();

  unsigned long now = millis();
  if (now - lastTempSent >= INTERVAL_SUHU_MS) {
    lastTempSent = now;

${readTempSnippet}

    char tempPayload[10];
    dtostrf(suhu, 1, 1, tempPayload);
    client.publish(TOPIC_SUHU, tempPayload, true);

    Serial.print("Suhu terkirim: ");
    Serial.print(tempPayload);
    Serial.println(" C");
  }
}
`;
  }, [
    ssid,
    password,
    topics.lampu1,
    topics.lampu2,
    topics.suhu,
    lamp1Pin,
    lamp2Pin,
    sensorPin,
    sensorMode,
    relayLogic,
    publishIntervalSec,
  ]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownload = () => {
    const blob = new Blob([generatedCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nodemcu_smarthome.ino';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Generator Kode NodeMCU ESP8266"
      className="w-full rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-semibold text-slate-900 tracking-tight">
            Generator Kode NodeMCU (ESP8266)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Sketsa Arduino (.ino) otomatis sinkron dengan topik MQTT aktif pada dasbor ini.
          </p>
        </div>
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700"
          aria-hidden="true"
        >
          <Code2 className="h-5 w-5" />
        </div>
      </div>

      {/* Wi-Fi & Hardware Form */}
      <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="nodemcu-ssid"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Nama Access Point (SSID)
          </label>
          <input
            id="nodemcu-ssid"
            type="text"
            value={ssid}
            onChange={(e) => setSsid(e.target.value)}
            placeholder="kelas charlie"
            className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>

        <div>
          <label
            htmlFor="nodemcu-password"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Password Wi-Fi
          </label>
          <div className="relative flex items-center">
            <input
              id="nodemcu-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="12345678"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-3.5 pr-11 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              className="absolute right-1.5 inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="nodemcu-pin-lampu1"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Pin Lampu 1 &amp; Lampu 2
          </label>
          <div className="grid grid-cols-2 gap-2">
            <select
              id="nodemcu-pin-lampu1"
              aria-label="Pin GPIO Lampu 1"
              value={lamp1Pin}
              onChange={(e) => setLamp1Pin(e.target.value)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              {NODEMCU_PINS.map((pin) => (
                <option key={pin} value={pin}>
                  Lampu 1: {pin}
                </option>
              ))}
            </select>
            <select
              aria-label="Pin GPIO Lampu 2"
              value={lamp2Pin}
              onChange={(e) => setLamp2Pin(e.target.value)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              {NODEMCU_PINS.map((pin) => (
                <option key={pin} value={pin}>
                  Lampu 2: {pin}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="nodemcu-relay-logic"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Logika Output &amp; Interval Suhu
          </label>
          <div className="grid grid-cols-2 gap-2">
            <select
              id="nodemcu-relay-logic"
              value={relayLogic}
              onChange={(e) => setRelayLogic(e.target.value as RelayLogic)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              <option value="active_high">Active HIGH (LED)</option>
              <option value="active_low">Active LOW (Relay)</option>
            </select>
            <div className="relative flex items-center">
              <input
                type="number"
                min={1}
                max={3600}
                aria-label="Interval kirim suhu dalam detik"
                value={publishIntervalSec}
                onChange={(e) => setPublishIntervalSec(Number(e.target.value) || 5)}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white pl-3 pr-10 py-2 font-mono text-xs text-slate-900 tabular-nums focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
              <span className="pointer-events-none absolute right-3 font-mono text-[11px] text-slate-400">
                dtk
              </span>
            </div>
          </div>
        </div>

        <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 mr-1">
              Sumber Sensor Suhu:
            </span>
            <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { id: 'dht11', label: 'DHT11' },
                  { id: 'dht22', label: 'DHT22' },
                  { id: 'simulasi', label: 'Tanpa Sensor (Simulasi)' },
                ] as const
              ).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSensorMode(option.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sensorMode === option.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {sensorMode !== 'simulasi' && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="nodemcu-sensor-pin"
                className="text-xs font-medium text-slate-600 whitespace-nowrap"
              >
                Pin Sensor:
              </label>
              <select
                id="nodemcu-sensor-pin"
                value={sensorPin}
                onChange={(e) => setSensorPin(e.target.value)}
                className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              >
                {NODEMCU_PINS.map((pin) => (
                  <option key={pin} value={pin}>
                    {pin}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Wiring Diagram */}
      <NodeMcuWiringDiagram
        lamp1Pin={lamp1Pin}
        lamp2Pin={lamp2Pin}
        sensorPin={sensorPin}
        sensorMode={sensorMode}
        relayLogic={relayLogic}
      />

      {/* Code Actions & Output */}
      <div className="mt-5 pt-4 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="text-xs text-slate-500">
            Library Arduino:{' '}
            <span className="font-mono text-slate-700">
              PubSubClient{sensorMode !== 'simulasi' ? ', DHT sensor library' : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Salin Kode</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-slate-900 text-xs font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unduh .ino</span>
            </button>
          </div>
        </div>

        <pre className="max-h-80 overflow-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
          <code>{generatedCode}</code>
        </pre>
      </div>
    </section>
  );
}
