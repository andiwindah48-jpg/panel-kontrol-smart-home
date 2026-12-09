import * as THREE from 'three';

export function createWoodFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D6A16B';
  ctx.fillRect(0, 0, 512, 512);

  // Basketweave / Parquet wood block tiles matching the minimalist living room floor
  const grid = 4;
  const cell = 512 / grid;

  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < grid; col++) {
      const x = col * cell;
      const y = row * cell;
      const isHorizontal = (row + col) % 2 === 0;
      const strips = 4;
      const stripSize = cell / strips;

      for (let s = 0; s < strips; s++) {
        const shift = (((row * 7 + col * 13 + s * 19) % 16) - 8);
        const r = Math.min(255, Math.max(0, 214 + shift));
        const g = Math.min(255, Math.max(0, 160 + Math.round(shift * 0.75)));
        const b = Math.min(255, Math.max(0, 105 + Math.round(shift * 0.55)));
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;

        if (isHorizontal) {
          ctx.fillRect(x, y + s * stripSize, cell, stripSize);
          ctx.strokeStyle = 'rgba(115, 72, 34, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y + s * stripSize, cell, stripSize);
        } else {
          ctx.fillRect(x + s * stripSize, y, stripSize, cell);
          ctx.strokeStyle = 'rgba(115, 72, 34, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x + s * stripSize, y, stripSize, cell);
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createBalconyTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D6CFC7';
  ctx.fillRect(0, 0, 256, 256);

  const step = 64;
  ctx.strokeStyle = 'rgba(120, 113, 108, 0.32)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 4);
  texture.anisotropy = maxAnisotropy;
  return texture;
}

export function createRugTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Cream/warm ivory woven rug base
  ctx.fillStyle = '#EAE0D5';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle geometric diamond lattice lines
  ctx.strokeStyle = '#C7B6A3';
  ctx.lineWidth = 6;
  const step = 64;
  for (let offset = -512; offset <= 1024; offset += step) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + 512, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(offset, 512);
    ctx.lineTo(offset + 512, 0);
    ctx.stroke();
  }

  // Woven outer border
  ctx.strokeStyle = '#D5C7B8';
  ctx.lineWidth = 18;
  ctx.strokeRect(12, 12, 488, 488);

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

  // Seamless matte white AC panel match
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
