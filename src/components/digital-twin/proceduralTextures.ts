import * as THREE from 'three';

export function createWoodFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E5A358';
  ctx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const plankH = 512 / plankRows;

  for (let row = 0; row < plankRows; row++) {
    const y = row * plankH;
    const toneShift = ((row * 37) % 18) - 9;
    const r = Math.min(255, Math.max(0, 228 + toneShift));
    const g = Math.min(255, Math.max(0, 160 + Math.round(toneShift * 0.8)));
    const b = Math.min(255, Math.max(0, 86 + Math.round(toneShift * 0.5)));

    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, y, 512, plankH);

    // Subtle wood grain streaks
    ctx.strokeStyle = 'rgba(138, 78, 22, 0.10)';
    ctx.lineWidth = 1;
    for (let gLine = 0; gLine < 6; gLine++) {
      const gy = y + 6 + gLine * (plankH / 7);
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(170, gy + 2, 340, gy - 2, 512, gy);
      ctx.stroke();
    }

    // Horizontal plank seam
    ctx.fillStyle = 'rgba(120, 66, 18, 0.35)';
    ctx.fillRect(0, y, 512, 2);

    // Staggered vertical plank joint
    const jointX = ((row * 193 + 96) % 440) + 36;
    ctx.fillRect(jointX, y, 2, plankH);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6B7280';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle woven fabric speckles
  for (let y = 0; y < 256; y += 3) {
    for (let x = 0; x < 256; x += 3) {
      const n = ((x * 73 + y * 139) % 29) - 14;
      const v = 108 + n;
      ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 6})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Soft woven border trim
  ctx.strokeStyle = 'rgba(55, 65, 81, 0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 240);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createWindowBackdropTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  // Bright daytime sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 384);
  skyGrad.addColorStop(0, '#60B5FF');
  skyGrad.addColorStop(0.65, '#BBE3FF');
  skyGrad.addColorStop(1, '#E2F4FF');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 512, 384);

  // Soft clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  const clouds = [
    [95, 92, 42],
    [135, 86, 52],
    [175, 96, 36],
    [350, 74, 38],
    [390, 68, 48],
    [425, 78, 32],
  ];
  for (const [cx, cy, r] of clouds) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stylized leafy green tree silhouettes along bottom of window
  const clusters = [
    [55, 340, 58, '#4CAF50'],
    [115, 315, 66, '#66BB6A'],
    [175, 348, 52, '#43A047'],
    [320, 345, 55, '#4CAF50'],
    [388, 305, 72, '#66BB6A'],
    [455, 336, 62, '#43A047'],
  ] as const;

  for (const [cx, cy, r, col] of clusters) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createLaptopScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, '#0EA5E9');
  grad.addColorStop(0.55, '#38BDF8');
  grad.addColorStop(1, '#1E3A8A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 320);

  // Minimalist mountain silhouette wallpaper
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.moveTo(0, 290);
  ctx.lineTo(130, 175);
  ctx.lineTo(230, 240);
  ctx.lineTo(345, 130);
  ctx.lineTo(512, 275);
  ctx.lineTo(512, 320);
  ctx.lineTo(0, 320);
  ctx.closePath();
  ctx.fill();

  // Snow cap highlight
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.beginPath();
  ctx.moveTo(345, 130);
  ctx.lineTo(312, 162);
  ctx.lineTo(342, 156);
  ctx.lineTo(372, 166);
  ctx.closePath();
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createAcDisplayCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function updateAcDisplayTexture(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  texture: THREE.CanvasTexture,
  acOn: boolean,
  tempValue: number | null,
) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Match the sleek matte-white AC chassis panel
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (acOn) {
    const label = tempValue !== null ? `${tempValue.toFixed(1)}°C` : '24.0°C';
    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#38BDF8';
    ctx.font = 'bold 54px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);
    ctx.restore();
  } else {
    ctx.fillStyle = '#CBD5E1';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('--', canvas.width / 2, canvas.height / 2);
  }

  texture.needsUpdate = true;
}
