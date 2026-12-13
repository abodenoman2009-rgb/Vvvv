import * as THREE from 'three';
import { sampleElevationGrid } from '../geo/projection';
import type { TerrainGridInfo } from '../types/ibb';

/**
 * Generates an organic highland relief & hypsometric contour CanvasTexture
 * tailored to Ibb ("اللواء الأخضر") — lush terraced valleys to limestone mountain peaks.
 */
export function createHighlandReliefTexture(
  terrain: TerrainGridInfo,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const texSize = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = texSize;
  canvas.height = texSize;
  const ctx = canvas.getContext('2d')!;
  const imgData = ctx.createImageData(texSize, texSize);
  const data = imgData.data;

  const spanX = terrain.xMax - terrain.xMin;
  const spanZ = terrain.zSouth - terrain.zNorth;

  // Find min/max for normalized hypsometric ramp
  let minH = Infinity;
  let maxH = -Infinity;
  for (let i = 0; i < terrain.heights.length; i += 4) {
    const h = terrain.heights[i];
    if (h < minH) minH = h;
    if (h > maxH) maxH = h;
  }
  const rangeH = Math.max(120, maxH - minH);

  for (let py = 0; py < texSize; py++) {
    const z = terrain.zNorth + (py / (texSize - 1)) * spanZ;
    for (let px = 0; px < texSize; px++) {
      const x = terrain.xMin + (px / (texSize - 1)) * spanX;
      const h = sampleElevationGrid(
        terrain.heights,
        terrain.size,
        terrain.xMin,
        terrain.xMax,
        terrain.zNorth,
        terrain.zSouth,
        x,
        z,
      );
      const hDx = sampleElevationGrid(
        terrain.heights,
        terrain.size,
        terrain.xMin,
        terrain.xMax,
        terrain.zNorth,
        terrain.zSouth,
        x + 18,
        z,
      );
      const hDz = sampleElevationGrid(
        terrain.heights,
        terrain.size,
        terrain.xMin,
        terrain.xMax,
        terrain.zNorth,
        terrain.zSouth,
        x,
        z + 18,
      );

      const t = Math.min(1, Math.max(0, (h - minH) / rangeH));
      const slope = Math.hypot(hDx - h, hDz - h) / 18;

      // Hypsometric palette: deep emerald valley -> terraced olive -> warm sandstone ridge -> peak limestone
      let r: number;
      let g: number;
      let b: number;

      if (t < 0.32) {
        const k = t / 0.32;
        r = 46 + k * 28;
        g = 80 + k * 34;
        b = 42 + k * 14;
      } else if (t < 0.65) {
        const k = (t - 0.32) / 0.33;
        r = 74 + k * 46;
        g = 114 + k * 16;
        b = 56 + k * 16;
      } else {
        const k = (t - 0.65) / 0.35;
        r = 120 + k * 44;
        g = 130 + k * 22;
        b = 72 + k * 34;
      }

      // Steep rocky slope accent
      const rockMix = Math.min(0.48, Math.max(0, (slope - 0.32) * 0.85));
      r = r * (1 - rockMix) + 112 * rockMix;
      g = g * (1 - rockMix) + 104 * rockMix;
      b = b * (1 - rockMix) + 86 * rockMix;

      // Crisp topographic contour lines every 40m & major every 160m
      const contourMinor = Math.abs(((h % 40) + 40) % 40 - 20);
      const contourMajor = Math.abs(((h % 160) + 160) % 160 - 80);
      if (contourMajor > 78.2) {
        r *= 0.62;
        g *= 0.64;
        b *= 0.58;
      } else if (contourMinor > 19.1) {
        r *= 0.84;
        g *= 0.86;
        b *= 0.82;
      }

      const idx = (py * texSize + px) * 4;
      data[idx] = Math.round(Math.min(255, Math.max(0, r)));
      data[idx + 1] = Math.round(Math.min(255, Math.max(0, g)));
      data[idx + 2] = Math.round(Math.min(255, Math.max(0, b)));
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createSatelliteTexture(
  satCanvas: HTMLCanvasElement,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(satCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createStoneBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Subtle Yemeni dressed stone courses
  const rows = 16;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = (r % 2) * 16;
    ctx.strokeStyle = '#555555';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    for (let x = offset; x < size; x += 32) {
      const shade = 115 + ((r * 17 + x * 7) % 35);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x + 1, y + 1, 30, rowH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(10, 14, 9, 0.55)');
  grad.addColorStop(0.55, 'rgba(10, 14, 9, 0.22)');
  grad.addColorStop(1, 'rgba(10, 14, 9, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
