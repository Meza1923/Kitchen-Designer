/**
 * Material looks for the 3D view (#25), generated in code (no image files): wood grain, marble, quartz, concrete,
 * floor planks and tiles. Each texture covers a square tile of known real size, and meshes get UVs in cm (box
 * mapping), so a pattern keeps its real scale on any surface.
 */
import * as THREE from 'three';
import type { TextureKind } from '../types';

/** Real size (cm) one texture tile covers. */
export const TILE_CM: Record<TextureKind, number> = {
  wood: 80,
  marble: 160,
  quartz: 60,
  concrete: 200,
  planks: 120, // six 20 cm planks
  tiles: 60, // floor: 2 × 2 tiles of 30 cm; backsplash uses its own subway tile size
};
const SUBWAY_TILE_CM = 30; // 4 rows of 7.5 cm high bricks

const SIZE = 512;

/** Deterministic random numbers, so a texture looks the same on every rebuild. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** The colour lightened (k > 0) or darkened (k < 0) by k (−1…1), as a CSS colour. */
function shade(hex: string, k: number, alpha = 1) {
  const c = rgb(hex).map((v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k)));
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}
const isDark = (hex: string) => {
  const [r, g, b] = rgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b < 110;
};

/** Fine wood grain running vertically over the whole canvas (x0..x1). */
function grain(g: CanvasRenderingContext2D, hex: string, r: () => number, x0: number, x1: number) {
  for (let i = 0; i < (x1 - x0) / 3; i++) {
    const x = x0 + r() * (x1 - x0);
    const k = (r() - 0.5) * 0.35;
    g.strokeStyle = shade(hex, k, 0.35 + r() * 0.35);
    g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath();
    const wobble = 2 + r() * 6;
    const phase = r() * Math.PI * 2;
    for (let y = 0; y <= SIZE; y += 16) {
      const xx = x + Math.sin(y / 70 + phase) * wobble;
      if (y === 0) g.moveTo(xx, y);
      else g.lineTo(xx, y);
    }
    g.stroke();
  }
  // A few knots / darker streaks.
  for (let i = 0; i < 2; i++) {
    g.fillStyle = shade(hex, -0.25, 0.25);
    g.beginPath();
    g.ellipse(x0 + r() * (x1 - x0), r() * SIZE, 3 + r() * 4, 10 + r() * 12, 0, 0, Math.PI * 2);
    g.fill();
  }
}

function speckle(g: CanvasRenderingContext2D, hex: string, r: () => number, n: number, size: number, spread: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = shade(hex, (r() - 0.5) * spread, 0.5 + r() * 0.5);
    const s = size * (0.4 + r());
    g.fillRect(r() * SIZE, r() * SIZE, s, s);
  }
}

function draw(kind: TextureKind | 'subway', hex: string, g: CanvasRenderingContext2D) {
  const r = rng(kind.length * 7919 + parseInt(hex.slice(1), 16));
  g.fillStyle = hex;
  g.fillRect(0, 0, SIZE, SIZE);
  switch (kind) {
    case 'wood':
      grain(g, hex, r, 0, SIZE);
      break;
    case 'planks': {
      const w = SIZE / 6;
      for (let p = 0; p < 6; p++) {
        // Each plank its own tone, two boards per column with staggered joints.
        const joint = r() * SIZE;
        for (const [y0, y1] of [
          [0, joint],
          [joint, SIZE],
        ]) {
          g.fillStyle = shade(hex, (r() - 0.5) * 0.18);
          g.fillRect(p * w, y0, w, y1 - y0);
        }
        g.save();
        g.beginPath();
        g.rect(p * w, 0, w, SIZE);
        g.clip();
        grain(g, hex, r, p * w, (p + 1) * w);
        g.restore();
        g.fillStyle = shade(hex, -0.45, 0.8);
        g.fillRect(p * w, 0, 1.5, SIZE); // seam
        g.fillRect(p * w, joint, w, 1.5); // end joint
      }
      break;
    }
    case 'tiles':
    case 'subway': {
      const grout = isDark(hex) ? shade(hex, 0.25) : shade(hex, -0.18);
      const rows = kind === 'tiles' ? 2 : 4;
      const cols = 2;
      const th = SIZE / rows;
      const tw = SIZE / cols;
      for (let y = 0; y < rows; y++)
        for (let x = -1; x < cols; x++) {
          const ox = kind === 'subway' && y % 2 ? tw / 2 : 0;
          g.fillStyle = shade(hex, (r() - 0.5) * 0.08);
          g.fillRect(x * tw + ox, y * th, tw, th);
          g.fillStyle = grout;
          g.fillRect(x * tw + ox, y * th, 3, th);
          g.fillRect(x * tw + ox, y * th, tw, 3);
        }
      // A soft sheen across each tile.
      speckle(g, hex, r, 400, 2, 0.08);
      break;
    }
    case 'marble': {
      speckle(g, hex, r, 1500, 3, 0.06);
      g.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        g.strokeStyle = shade(hex, isDark(hex) ? 0.45 : -0.35, 0.25 + r() * 0.45);
        g.lineWidth = 0.6 + r() * 2.4;
        g.beginPath();
        let x = r() * SIZE;
        let y = 0;
        g.moveTo(x, y);
        while (y < SIZE) {
          x += (r() - 0.5) * 70;
          y += 20 + r() * 40;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      break;
    }
    case 'quartz':
      speckle(g, hex, r, 5000, 2, 0.35);
      speckle(g, hex, r, 300, 3, 0.7);
      break;
    case 'concrete':
      for (let i = 0; i < 90; i++) {
        g.fillStyle = shade(hex, (r() - 0.5) * 0.12, 0.35);
        g.beginPath();
        g.arc(r() * SIZE, r() * SIZE, 10 + r() * 60, 0, Math.PI * 2);
        g.fill();
      }
      speckle(g, hex, r, 3000, 1.5, 0.25);
      break;
  }
}

const cache = new Map<string, THREE.Texture>();

/**
 * The texture for a material look in a colour, or null where there is no canvas (tests). Textures are shared and
 * kept for the session (they are small), so disposing a model never disposes them.
 */
export function materialTexture(kind: TextureKind, hex: string, area?: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const look = kind === 'tiles' && area === 'backsplash' ? 'subway' : kind;
  const key = `${look}:${hex}`;
  let tex = cache.get(key);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const g = c.getContext('2d');
    if (!g) return null;
    draw(look, hex, g);
    tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.userData.shared = true;
    cache.set(key, tex);
  }
  return tex;
}

/** The real size (cm) one tile of this look covers on this surface. */
export const tileCm = (kind: TextureKind, area?: string) =>
  kind === 'tiles' && area === 'backsplash' ? SUBWAY_TILE_CM : TILE_CM[kind];

/**
 * Box-mapped UVs in units of `tile` cm, from each vertex's world-sized position and its normal: tops use X/Z, sides
 * along their face. Works for boxes, rounded boxes and flat shapes.
 */
export function worldUVs(geom: THREE.BufferGeometry, tile: number, offset = new THREE.Vector3()) {
  const pos = geom.getAttribute('position');
  const nor = geom.getAttribute('normal');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + offset.x;
    const y = pos.getY(i) + offset.y;
    const z = pos.getZ(i) + offset.z;
    const [nx, ny, nz] = nor ? [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))] : [0, 0, 1];
    const [u, v] = ny >= nx && ny >= nz ? [x, z] : nx >= nz ? [z, y] : [x, y];
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
