import { useMemo, useState } from 'react';
import type { TemperaturePoint } from '../types/mqtt';

interface TemperatureChartProps {
  history: TemperaturePoint[];
}

function formatTimeHHMMSS(date: Date): string {
  return date
    .toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    })
    .replace(/\./g, ':');
}

const CHART_WIDTH = 640;
const CHART_HEIGHT = 176;
const PAD_TOP = 14;
const PAD_RIGHT = 12;
const PAD_BOTTOM = 24;
const PAD_LEFT = 44;

export function TemperatureChart({ history }: TemperatureChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const stats = useMemo(() => {
    if (history.length === 0) {
      return null;
    }
    let min = history[0].value;
    let max = history[0].value;
    for (const point of history) {
      if (point.value < min) min = point.value;
      if (point.value > max) max = point.value;
    }
    return { min, max };
  }, [history]);

  if (history.length === 0) {
    return (
      <div className="mt-5 pt-4 border-t border-slate-100">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h3 className="text-xs font-semibold text-slate-700">
            Grafik Tren Suhu Real-Time
          </h3>
          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
            0 sampel
          </span>
        </div>
        <div className="flex h-36 items-center justify-center rounded-lg bg-slate-50 px-4 text-center text-xs text-slate-500">
          Menunggu data suhu masuk untuk menampilkan grafik tren real-time.
        </div>
      </div>
    );
  }

  const rawMin = stats!.min;
  const rawMax = stats!.max;
  const rawSpan = rawMax - rawMin;
  const pad = Math.max(rawSpan * 0.25, 1.0);
  const yMin = Math.floor((rawMin - pad) * 2) / 2;
  const yMax = Math.ceil((rawMax + pad) * 2) / 2;
  const ySpan = Math.max(yMax - yMin, 1);

  const plotWidth = CHART_WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const points = history.map((item, idx) => {
    const x =
      history.length === 1
        ? PAD_LEFT + plotWidth / 2
        : PAD_LEFT + (idx / (history.length - 1)) * plotWidth;
    const y = PAD_TOP + ((yMax - item.value) / ySpan) * plotHeight;
    return { x, y, ...item };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(PAD_TOP + plotHeight).toFixed(1)} L ${points[0].x.toFixed(1)} ${(PAD_TOP + plotHeight).toFixed(1)} Z`
      : '';

  const yTicks = [yMax, yMin + ySpan / 2, yMin];
  const activePoint =
    hoveredIndex !== null && points[hoveredIndex]
      ? points[hoveredIndex]
      : points[points.length - 1];

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (points.length === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * CHART_WIDTH;

    let closestIdx = 0;
    let closestDist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const dist = Math.abs(points[i].x - svgX);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }
    setHoveredIndex(closestIdx);
  };

  return (
    <div className="mt-5 pt-4 border-t border-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <h3 className="text-xs font-semibold text-slate-700">
          Grafik Tren Suhu Real-Time
        </h3>
        <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-slate-500 tabular-nums">
          <span>Min: {stats!.min.toFixed(1)} °C</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>Maks: {stats!.max.toFixed(1)} °C</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            {hoveredIndex !== null ? 'Titik' : 'Terbaru'}:{' '}
            <strong className="font-semibold text-slate-900">
              {activePoint.value.toFixed(1)} °C
            </strong>{' '}
            ({formatTimeHHMMSS(activePoint.timestamp)})
          </span>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="w-full h-44 select-none touch-pan-y"
          role="img"
          aria-label={`Grafik tren suhu ruangan dari ${history.length} pembacaan terakhir`}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoveredIndex(null)}
        >
          <defs>
            <linearGradient id="temp-area-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0284C7" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {yTicks.map((tick, idx) => {
            const y = PAD_TOP + ((yMax - tick) / ySpan) * plotHeight;
            return (
              <g key={idx}>
                <line
                  x1={PAD_LEFT}
                  y1={y}
                  x2={CHART_WIDTH - PAD_RIGHT}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                  strokeDasharray={idx === 2 ? undefined : '3 3'}
                />
                <text
                  x={PAD_LEFT - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick.toFixed(1)}°
                </text>
              </g>
            );
          })}

          {/* Area Fill */}
          {areaPath && <path d={areaPath} fill="url(#temp-area-grad)" />}

          {/* Single Point Reference Line */}
          {points.length === 1 && (
            <line
              x1={PAD_LEFT}
              y1={points[0].y}
              x2={CHART_WIDTH - PAD_RIGHT}
              y2={points[0].y}
              stroke="#0284C7"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              opacity="0.5"
            />
          )}

          {/* Trend Line */}
          {points.length >= 2 && (
            <path
              d={linePath}
              fill="none"
              stroke="#0284C7"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Active Guide Line */}
          {activePoint && (
            <line
              x1={activePoint.x}
              y1={PAD_TOP}
              x2={activePoint.x}
              y2={PAD_TOP + plotHeight}
              stroke="#94A3B8"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          )}

          {/* Data Points */}
          {points.map((pt, idx) => {
            const isHighlighted =
              hoveredIndex !== null ? idx === hoveredIndex : idx === points.length - 1;
            return (
              <circle
                key={`${pt.timestamp.getTime()}-${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={isHighlighted ? 4.5 : 2.5}
                fill={isHighlighted ? '#0284C7' : '#FFFFFF'}
                stroke="#0284C7"
                strokeWidth={isHighlighted ? 2 : 1.5}
              />
            );
          })}

          {/* X-Axis Timestamps */}
          <text
            x={PAD_LEFT}
            y={CHART_HEIGHT - 5}
            textAnchor="start"
            fill="#64748B"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            {formatTimeHHMMSS(points[0].timestamp)}
          </text>
          {points.length >= 2 && (
            <text
              x={CHART_WIDTH - PAD_RIGHT}
              y={CHART_HEIGHT - 5}
              textAnchor="end"
              fill="#64748B"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {formatTimeHHMMSS(points[points.length - 1].timestamp)}
            </text>
          )}
        </svg>
      </div>
    </div>
  );
}
