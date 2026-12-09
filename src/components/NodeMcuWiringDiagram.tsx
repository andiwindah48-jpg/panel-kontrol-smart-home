import { useEffect, useState } from 'react';
import { AlertTriangle, Camera, Cpu } from 'lucide-react';

interface NodeMcuWiringDiagramProps {
  lamp1Pin: string;
  lamp2Pin: string;
  sensorPin: string;
  sensorMode: 'simulasi' | 'dht11' | 'dht22';
  relayLogic: 'active_high' | 'active_low';
}

const GPIO_MAP: Record<string, string> = {
  D0: 'GPIO16',
  D1: 'GPIO5',
  D2: 'GPIO4',
  D3: 'GPIO0',
  D4: 'GPIO2',
  D5: 'GPIO14',
  D6: 'GPIO12',
  D7: 'GPIO13',
  D8: 'GPIO15',
};

const HARDWARE_IMAGES = {
  led: {
    src: '/src/assets/images/nodemcu_led_prototype_1796803994282.jpg',
    alt: 'Ilustrasi realistik prototipe NodeMCU ESP8266 di atas breadboard dengan 2 lampu LED, resistor 220 ohm, dan sensor suhu DHT11',
    caption: 'Prototipe NodeMCU ESP8266 + Breadboard + 2 LED (220Ω) + Sensor DHT11',
  },
  relay: {
    src: '/src/assets/images/nodemcu_relay_prototype_1796803994706.jpg',
    alt: 'Ilustrasi realistik NodeMCU ESP8266 terhubung ke modul relay 2-channel dan sensor suhu DHT11',
    caption: 'Rangkaian NodeMCU ESP8266 + Modul Relay 2-Channel 5V + Sensor DHT11',
  },
} as const;

export function NodeMcuWiringDiagram({
  lamp1Pin,
  lamp2Pin,
  sensorPin,
  sensorMode,
  relayLogic,
}: NodeMcuWiringDiagramProps) {
  const usesDht = sensorMode === 'dht11' || sensorMode === 'dht22';
  const isRelay = relayLogic === 'active_low';

  const [photoVariant, setPhotoVariant] = useState<'led' | 'relay'>(isRelay ? 'relay' : 'led');
  const [imageError, setImageError] = useState<Record<'led' | 'relay', boolean>>({
    led: false,
    relay: false,
  });

  useEffect(() => {
    setPhotoVariant(isRelay ? 'relay' : 'led');
  }, [isRelay]);

  const pinConflict =
    lamp1Pin === lamp2Pin ||
    (usesDht && (sensorPin === lamp1Pin || sensorPin === lamp2Pin));

  const formatPin = (pin: string) => `${pin} (${GPIO_MAP[pin] ?? pin})`;
  const activePhoto = HARDWARE_IMAGES[photoVariant];

  return (
    <div className="mt-5 pt-5 border-t border-slate-100">
      {/* Realistic Hardware Illustration */}
      <div className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-slate-700" aria-hidden="true" />
            <h3 className="text-xs font-semibold text-slate-800">
              Ilustrasi Realistik Rangkaian Alat
            </h3>
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPhotoVariant('led')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                photoVariant === 'led'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Versi LED Breadboard
            </button>
            <button
              type="button"
              onClick={() => setPhotoVariant('relay')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                photoVariant === 'relay'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Versi Modul Relay
            </button>
          </div>
        </div>

        <figure className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
          {imageError[photoVariant] ? (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-slate-100 px-4 text-center text-slate-500">
              <Cpu className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="text-xs font-medium text-slate-600">{activePhoto.caption}</p>
            </div>
          ) : (
            <img
              src={activePhoto.src}
              alt={activePhoto.alt}
              referrerPolicy="no-referrer"
              onError={() =>
                setImageError((prev) => ({ ...prev, [photoVariant]: true }))
              }
              className="aspect-video w-full object-cover block"
            />
          )}
          <figcaption className="border-t border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-600">
            {activePhoto.caption}
          </figcaption>
        </figure>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pt-4 border-t border-slate-100">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-slate-700" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-slate-800">
            Diagram Wiring NodeMCU ESP8266
          </h3>
        </div>
        <span className="font-mono text-[11px] text-slate-500">
          {isRelay ? 'Modul Relay 2-Channel (Active LOW)' : '2× LED + Resistor 220Ω (Active HIGH)'}
          {' · '}
          {usesDht ? `Sensor ${sensorMode.toUpperCase()}` : 'Suhu Simulasi'}
        </span>
      </div>

      {pinConflict && (
        <div
          role="alert"
          className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
          <span>
            Terdeteksi bentrok pin GPIO. Pastikan Lampu 1, Lampu 2, dan Sensor menggunakan pin NodeMCU yang berbeda.
          </span>
        </div>
      )}

      {/* Responsive Orthogonal SVG Wiring Schematic */}
      <div className="w-full overflow-x-auto rounded-lg border border-slate-200 bg-[#FAFBFD] p-2 sm:p-3">
        <svg
          viewBox="0 0 720 330"
          className="w-full min-w-[560px] h-auto select-none"
          role="img"
          aria-label="Diagram pengkabelan NodeMCU ESP8266 ke lampu dan sensor suhu"
        >
          {/* NodeMCU ESP8266 Board */}
          <rect
            x="24"
            y="26"
            width="196"
            height="278"
            rx="10"
            fill="#0F172A"
            stroke="#334155"
            strokeWidth="1.5"
          />
          {/* WiFi PCB Antenna motif */}
          <path
            d="M 42 48 L 62 48 L 62 60 L 82 60 L 82 48 L 102 48"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeLinecap="square"
          />
          <text
            x="40"
            y="84"
            fill="#F8FAFC"
            fontSize="12"
            fontWeight="700"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            NodeMCU ESP8266
          </text>
          <text
            x="40"
            y="100"
            fill="#94A3B8"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            ESP-12E · 3.3V Logic
          </text>

          {/* ESP-12E Shield Box */}
          <rect
            x="42"
            y="120"
            width="74"
            height="86"
            rx="4"
            fill="#1E293B"
            stroke="#475569"
            strokeWidth="1"
          />
          <text
            x="79"
            y="167"
            textAnchor="middle"
            fill="#CBD5E1"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            ESP-12E
          </text>

          {/* USB Port */}
          <rect
            x="76"
            y="286"
            width="56"
            height="18"
            rx="3"
            fill="#475569"
            stroke="#94A3B8"
            strokeWidth="1"
          />
          <text
            x="104"
            y="298"
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize="8.5"
            fontFamily="JetBrains Mono, monospace"
          >
            USB 5V
          </text>

          {/* NodeMCU Right Pin Labels & Pads */}
          {[
            { y: 58, label: 'VIN (5V)', active: isRelay, color: '#DC2626' },
            { y: 92, label: '3V3', active: usesDht, color: '#EA580C' },
            { y: 126, label: 'GND', active: true, color: '#334155' },
            { y: 172, label: formatPin(lamp1Pin), active: true, color: '#16A34A' },
            { y: 214, label: formatPin(lamp2Pin), active: true, color: '#0284C7' },
            { y: 262, label: formatPin(sensorPin), active: usesDht, color: '#7C3AED' },
          ].map((pin) => (
            <g key={pin.y} opacity={pin.active ? 1 : 0.35}>
              <text
                x="200"
                y={pin.y + 3.5}
                textAnchor="end"
                fill="#E2E8F0"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {pin.label}
              </text>
              <circle
                cx="214"
                cy={pin.y}
                r="4.5"
                fill={pin.active ? pin.color : '#64748B'}
                stroke="#F8FAFC"
                strokeWidth="1.5"
              />
            </g>
          ))}

          {/* =================== WIRES: POWER & SIGNALS =================== */}

          {/* 1. VIN (5V) -> Relay VCC (Only in Relay mode) */}
          {isRelay && (
            <path
              d="M 219 58 L 444 58"
              fill="none"
              stroke="#DC2626"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          )}

          {/* 2. 3V3 -> DHT VCC (Only if DHT sensor active) */}
          {usesDht && (
            <path
              d="M 219 92 L 266 92 L 266 226 L 444 226"
              fill="none"
              stroke="#EA580C"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          )}

          {/* 3. GND Bus (NodeMCU GND y=126 -> x=292 bus) */}
          <path
            d={
              isRelay
                ? 'M 219 126 L 292 126 L 292 84 L 444 84'
                : 'M 219 126 L 292 126 L 292 142 L 444 142'
            }
            fill="none"
            stroke="#334155"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {usesDht && (
            <>
              <circle cx="292" cy="126" r="3.5" fill="#334155" />
              <path
                d="M 292 126 L 292 282 L 444 282"
                fill="none"
                stroke="#334155"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </>
          )}

          {/* 4. Lampu 1 Signal Wire */}
          <path
            d={
              isRelay
                ? 'M 219 172 L 322 172 L 322 110 L 444 110'
                : 'M 219 172 L 322 172 L 322 62 L 444 62'
            }
            fill="none"
            stroke="#16A34A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* 5. Lampu 2 Signal Wire */}
          <path
            d={
              isRelay
                ? 'M 219 214 L 352 214 L 352 136 L 444 136'
                : 'M 219 214 L 352 214 L 352 104 L 444 104'
            }
            fill="none"
            stroke="#0284C7"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />

          {/* 6. Sensor DATA Signal Wire */}
          {usesDht && (
            <path
              d="M 219 262 L 382 262 L 382 254 L 444 254"
              fill="none"
              stroke="#7C3AED"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          )}

          {/* =================== TOP RIGHT: LAMP OUTPUT MODULE =================== */}
          {isRelay ? (
            <g>
              <rect
                x="448"
                y="26"
                width="248"
                height="134"
                rx="8"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <text
                x="464"
                y="46"
                fill="#0F172A"
                fontSize="11.5"
                fontWeight="700"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Modul Relay 2-Channel
              </text>

              {[
                { y: 58, label: 'VCC (5V)', color: '#DC2626' },
                { y: 84, label: 'GND', color: '#334155' },
                { y: 110, label: 'IN1 (Lampu 1)', color: '#16A34A' },
                { y: 136, label: 'IN2 (Lampu 2)', color: '#0284C7' },
              ].map((term) => (
                <g key={term.y}>
                  <circle
                    cx="448"
                    cy={term.y}
                    r="4"
                    fill={term.color}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x="460"
                    y={term.y + 3.5}
                    fill="#334155"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {term.label}
                  </text>
                </g>
              ))}

              {/* Relay Output Side Boxes */}
              <rect
                x="582"
                y="64"
                width="98"
                height="32"
                rx="5"
                fill="#F0FDF4"
                stroke="#BBF7D0"
              />
              <text
                x="631"
                y="84"
                textAnchor="middle"
                fill="#166534"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                CH1 → Lampu 1
              </text>

              <rect
                x="582"
                y="108"
                width="98"
                height="32"
                rx="5"
                fill="#F0F9FF"
                stroke="#BAE6FD"
              />
              <text
                x="631"
                y="128"
                textAnchor="middle"
                fill="#075985"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                CH2 → Lampu 2
              </text>
            </g>
          ) : (
            <g>
              <rect
                x="448"
                y="26"
                width="248"
                height="136"
                rx="8"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <text
                x="464"
                y="46"
                fill="#0F172A"
                fontSize="11.5"
                fontWeight="700"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Rangkaian LED + Resistor 220Ω
              </text>

              {/* LED 1 Row (y=62) */}
              <circle cx="448" cy="62" r="4" fill="#16A34A" stroke="#FFFFFF" strokeWidth="1.5" />
              <line x1="452" y1="62" x2="478" y2="62" stroke="#16A34A" strokeWidth="2" />
              <rect x="478" y="55" width="38" height="14" rx="2" fill="#F8FAFC" stroke="#64748B" />
              <text x="497" y="65" textAnchor="middle" fill="#334155" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                220Ω
              </text>
              <line x1="516" y1="62" x2="544" y2="62" stroke="#16A34A" strokeWidth="2" />
              <circle cx="556" cy="62" r="10" fill="#DCFCE7" stroke="#16A34A" strokeWidth="1.8" />
              <text x="574" y="66" fill="#166534" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                LED 1 (+)
              </text>
              <path d="M 556 72 L 556 142" fill="none" stroke="#334155" strokeWidth="1.8" />

              {/* LED 2 Row (y=104) */}
              <circle cx="448" cy="104" r="4" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />
              <line x1="452" y1="104" x2="478" y2="104" stroke="#0284C7" strokeWidth="2" />
              <rect x="478" y="97" width="38" height="14" rx="2" fill="#F8FAFC" stroke="#64748B" />
              <text x="497" y="107" textAnchor="middle" fill="#334155" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                220Ω
              </text>
              <line x1="516" y1="104" x2="544" y2="104" stroke="#0284C7" strokeWidth="2" />
              <circle cx="556" cy="104" r="10" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.8" />
              <text x="574" y="108" fill="#075985" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
                LED 2 (+)
              </text>
              <path d="M 556 114 L 556 142" fill="none" stroke="#334155" strokeWidth="1.8" />

              {/* Common GND Rail */}
              <circle cx="448" cy="142" r="4" fill="#334155" stroke="#FFFFFF" strokeWidth="1.5" />
              <line x1="452" y1="142" x2="556" y2="142" stroke="#334155" strokeWidth="2" />
              <circle cx="556" cy="142" r="3" fill="#334155" />
              <text x="574" y="145.5" fill="#475569" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                Katoda (-) → GND
              </text>
            </g>
          )}

          {/* =================== BOTTOM RIGHT: TEMPERATURE SENSOR MODULE =================== */}
          {usesDht ? (
            <g>
              <rect
                x="448"
                y="188"
                width="248"
                height="116"
                rx="8"
                fill="#FFFFFF"
                stroke="#CBD5E1"
                strokeWidth="1.5"
              />
              <text
                x="464"
                y="208"
                fill="#0F172A"
                fontSize="11.5"
                fontWeight="700"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Sensor Suhu {sensorMode.toUpperCase()}
              </text>

              {[
                { y: 226, label: 'VCC (3.3V)', color: '#EA580C' },
                { y: 254, label: 'DATA (Sinyal)', color: '#7C3AED' },
                { y: 282, label: 'GND', color: '#334155' },
              ].map((term) => (
                <g key={term.y}>
                  <circle
                    cx="448"
                    cy={term.y}
                    r="4"
                    fill={term.color}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <text
                    x="460"
                    y={term.y + 3.5}
                    fill="#334155"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {term.label}
                  </text>
                </g>
              ))}

              {/* Sensor Note Box */}
              <rect
                x="568"
                y="222"
                width="114"
                height="62"
                rx="6"
                fill="#F5F3FF"
                stroke="#DDD6FE"
              />
              <text
                x="625"
                y="246"
                textAnchor="middle"
                fill="#5B21B6"
                fontSize="9.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                Pull-up 10kΩ
              </text>
              <text
                x="625"
                y="262"
                textAnchor="middle"
                fill="#6D28D9"
                fontSize="8.5"
                fontFamily="Public Sans, sans-serif"
              >
                VCC ↔ DATA
              </text>
              <text
                x="625"
                y="274"
                textAnchor="middle"
                fill="#6D28D9"
                fontSize="8.5"
                fontFamily="Public Sans, sans-serif"
              >
                (jika modul 4-pin)
              </text>
            </g>
          ) : (
            <g>
              <rect
                x="448"
                y="188"
                width="248"
                height="116"
                rx="8"
                fill="#F8FAFC"
                stroke="#CBD5E1"
                strokeWidth="1.5"
                strokeDasharray="5 4"
              />
              <text
                x="572"
                y="240"
                textAnchor="middle"
                fill="#475569"
                fontSize="11"
                fontWeight="600"
                fontFamily="Plus Jakarta Sans, sans-serif"
              >
                Mode Simulasi Suhu Internal
              </text>
              <text
                x="572"
                y="260"
                textAnchor="middle"
                fill="#64748B"
                fontSize="9.5"
                fontFamily="Public Sans, sans-serif"
              >
                Tidak perlu kabel sensor DHT fisik.
              </text>
            </g>
          )}
        </svg>
      </div>

      {/* Tabular Pin Mapping Reference Table */}
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-3 font-semibold">Komponen</th>
              <th className="py-2 px-3 font-semibold">Pin Komponen</th>
              <th className="py-2 px-3 font-semibold">Pin NodeMCU</th>
              <th className="py-2 pl-3 font-semibold">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            <tr>
              <td className="py-2 pr-3 font-medium text-slate-900">
                {isRelay ? 'Relay CH1 (Lampu 1)' : 'LED 1 (+ 220Ω)'}
              </td>
              <td className="py-2 px-3 font-mono">{isRelay ? 'IN1' : 'Anoda (+)'}</td>
              <td className="py-2 px-3 font-mono font-semibold text-emerald-700">
                {formatPin(lamp1Pin)}
              </td>
              <td className="py-2 pl-3 text-slate-500">
                {isRelay ? 'Aktif saat LOW' : 'Katoda (-) ke GND'}
              </td>
            </tr>
            <tr>
              <td className="py-2 pr-3 font-medium text-slate-900">
                {isRelay ? 'Relay CH2 (Lampu 2)' : 'LED 2 (+ 220Ω)'}
              </td>
              <td className="py-2 px-3 font-mono">{isRelay ? 'IN2' : 'Anoda (+)'}</td>
              <td className="py-2 px-3 font-mono font-semibold text-sky-700">
                {formatPin(lamp2Pin)}
              </td>
              <td className="py-2 pl-3 text-slate-500">
                {isRelay ? 'Aktif saat LOW' : 'Katoda (-) ke GND'}
              </td>
            </tr>
            {isRelay && (
              <tr>
                <td className="py-2 pr-3 font-medium text-slate-900">Modul Relay Power</td>
                <td className="py-2 px-3 font-mono">VCC / GND</td>
                <td className="py-2 px-3 font-mono font-semibold text-red-700">
                  VIN (5V) / GND
                </td>
                <td className="py-2 pl-3 text-slate-500">
                  Relay 5V membutuhkan daya dari pin VIN
                </td>
              </tr>
            )}
            {usesDht && (
              <>
                <tr>
                  <td className="py-2 pr-3 font-medium text-slate-900">
                    Sensor {sensorMode.toUpperCase()} Data
                  </td>
                  <td className="py-2 px-3 font-mono">DATA / OUT</td>
                  <td className="py-2 px-3 font-mono font-semibold text-violet-700">
                    {formatPin(sensorPin)}
                  </td>
                  <td className="py-2 pl-3 text-slate-500">
                    Gunakan resistor pull-up 10kΩ jika tipe 4-pin
                  </td>
                </tr>
                <tr>
                  <td className="py-2 pr-3 font-medium text-slate-900">
                    Sensor {sensorMode.toUpperCase()} Power
                  </td>
                  <td className="py-2 px-3 font-mono">VCC / GND</td>
                  <td className="py-2 px-3 font-mono font-semibold text-orange-700">
                    3V3 / GND
                  </td>
                  <td className="py-2 pl-3 text-slate-500">
                    Suplai daya 3.3V dari NodeMCU
                  </td>
                </tr>
              </>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
