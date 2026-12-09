export type ParsedVoiceAction =
  | { type: 'lamp'; lampId: 'lampu1' | 'lampu2'; command: 'ON' | 'OFF'; label: string }
  | { type: 'all_lamps'; command: 'ON' | 'OFF'; label: string }
  | { type: 'ac'; on: boolean; label: string }
  | { type: 'ac_swing'; swing: boolean; label: string }
  | { type: 'tab'; tab: 'control' | 'twin3d'; label: string }
  | { type: 'temperature'; value: number; label: string };

function normalizeSpokenNumbers(text: string): string {
  return text
    .toLowerCase()
    .replace(/\bsatu\b/g, '1')
    .replace(/\bpertama\b/g, '1')
    .replace(/\bdua\b/g, '2')
    .replace(/\bkedua\b/g, '2')
    .replace(/,/g, '.')
    .trim();
}

export function parseVoiceCommand(rawTranscript: string): ParsedVoiceAction | null {
  const text = normalizeSpokenNumbers(rawTranscript);
  if (!text) return null;

  const wantsOn =
    /\b(nyala|nyalakan|hidup|hidupkan|buka|aktifkan|on|turn on|switch on)\b/.test(text);
  const wantsOff =
    /\b(mati|matikan|padam|padamkan|tutup|nonaktifkan|off|turn off|switch off)\b/.test(text);

  // 1. All Lamps
  if (/\b(semua lampu|kedua lampu|all lamp|all lights)\b/.test(text)) {
    if (wantsOn && !wantsOff) {
      return { type: 'all_lamps', command: 'ON', label: 'Semua Lampu -> ON' };
    }
    if (wantsOff && !wantsOn) {
      return { type: 'all_lamps', command: 'OFF', label: 'Semua Lampu -> OFF' };
    }
  }

  // 2. Lampu 1 (Lampu Lantai)
  if (/\b(lampu\s*1|lampu\s*lantai|lampu\s*sudut|lamp\s*1|light\s*1)\b/.test(text)) {
    if (wantsOn && !wantsOff) {
      return { type: 'lamp', lampId: 'lampu1', command: 'ON', label: 'Lampu 1 -> ON' };
    }
    if (wantsOff && !wantsOn) {
      return { type: 'lamp', lampId: 'lampu1', command: 'OFF', label: 'Lampu 1 -> OFF' };
    }
  }

  // 3. Lampu 2 (Lampu Meja Konsol)
  if (/\b(lampu\s*2|lampu\s*meja|lampu\s*konsol|lamp\s*2|light\s*2)\b/.test(text)) {
    if (wantsOn && !wantsOff) {
      return { type: 'lamp', lampId: 'lampu2', command: 'ON', label: 'Lampu 2 -> ON' };
    }
    if (wantsOff && !wantsOn) {
      return { type: 'lamp', lampId: 'lampu2', command: 'OFF', label: 'Lampu 2 -> OFF' };
    }
  }

  // 4. AC Swing
  if (/\bswing\b/.test(text)) {
    if (wantsOn && !wantsOff) {
      return { type: 'ac_swing', swing: true, label: 'Swing AC -> Aktif' };
    }
    if (wantsOff || /\b(diam|henti|berhenti|stop)\b/.test(text)) {
      return { type: 'ac_swing', swing: false, label: 'Swing AC -> Diam' };
    }
  }

  // 5. AC Power
  if (/\b(ac|pendingin|air conditioner)\b/.test(text)) {
    if (wantsOn && !wantsOff) {
      return { type: 'ac', on: true, label: 'AC -> ON' };
    }
    if (wantsOff && !wantsOn) {
      return { type: 'ac', on: false, label: 'AC -> OFF' };
    }
  }

  // 6. Tab Navigation
  if (/\b(3d|digital twin|ruangan 3d|tiga dimensi)\b/.test(text)) {
    return { type: 'tab', tab: 'twin3d', label: 'Pindah ke Tab Digital Twin 3D' };
  }
  if (/\b(panel kontrol|kontrol|dashboard|beranda)\b/.test(text)) {
    return { type: 'tab', tab: 'control', label: 'Pindah ke Tab Panel Kontrol' };
  }

  // 7. Temperature Simulation via Voice (e.g. "atur suhu 26", "suhu 28.5")
  const tempMatch = text.match(/\bsuhu(?:\s+ke|\s+menjadi)?\s+([+-]?\d+(?:\.\d+)?)\b/);
  if (tempMatch) {
    const val = Number(tempMatch[1]);
    if (Number.isFinite(val) && val >= -20 && val <= 60) {
      return { type: 'temperature', value: val, label: `Kirim Suhu -> ${val.toFixed(1)} °C` };
    }
  }

  return null;
}
