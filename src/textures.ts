import * as THREE from 'three';
import {
  COLOR_PALETTES,
  CONE_RADIUS,
  HYPERBOLA_X,
  MaterialFinish,
  PieceId,
} from './conicMath';

export interface PieceMaterialPair {
  face: THREE.MeshStandardMaterial;
  edge: THREE.MeshStandardMaterial;
}

export interface MaterialBundle {
  pieces: Record<PieceId, PieceMaterialPair>;
  floorMap: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  dispose: () => void;
}

// Deterministic pseudo-random generator for organic kraft fibers & pulp speckles
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawKraftPaperBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  finish: MaterialFinish,
  seed: number
) {
  const rand = mulberry32(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Remove birch-yellow streaks; use refined subtle matte corrugated cardboard texture for all 3 colorways
  const ribSpacing = Math.max(8, Math.round(w / 92));
  for (let x = 0; x < w; x += ribSpacing) {
    const grad = ctx.createLinearGradient(x, 0, x + ribSpacing, 0);
    grad.addColorStop(0, 'rgba(54, 38, 27, 0.042)');
    grad.addColorStop(0.5, 'rgba(232, 235, 233, 0.028)');
    grad.addColorStop(1, 'rgba(54, 38, 27, 0.042)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribSpacing, h);
  }

  // Fine horizontal & diagonal paper fibers
  for (let i = 0; i < 3200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 4 + rand() * 18;
    const ang = (rand() - 0.5) * 0.55;
    const dark = rand() > 0.4;
    ctx.strokeStyle = dark
      ? `rgba(62, 43, 30, ${0.022 + rand() * 0.045})`
      : `rgba(228, 232, 229, ${0.02 + rand() * 0.038})`;
    ctx.lineWidth = 0.5 + rand() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Tiny pulp speckles
  for (let i = 0; i < 2400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.4 + rand() * 1.1;
    ctx.fillStyle =
      rand() > 0.25 ? `rgba(54, 38, 26, ${0.028 + rand() * 0.07})` : `rgba(232, 236, 233, ${0.035 + rand() * 0.06})`;
    ctx.fillRect(x, y, r, r);
  }

  // Subtle matte tonal vignette so large boards feel architectural & tactile
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.15, w * 0.5, h * 0.5, w * 0.68);
  vig.addColorStop(0, 'rgba(232, 235, 233, 0.035)');
  vig.addColorStop(1, 'rgba(42, 30, 21, 0.085)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

function drawCorrugatedEdgeTexture(
  edgeLight: string,
  edgeDark: string,
  finish: MaterialFinish,
  maxAnisotropy: number
): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  // Corrugated cardboard edge harmonized to coffee brown & light grey
  ctx.fillStyle = '#332318';
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#141414';
  bCtx.fillRect(0, 0, w, h);

  const fluteCount = 4;
  const bandTop = h * 0.14;
  const bandBot = h * 0.86;
  const mid = h * 0.5;
  const amp = (bandBot - bandTop) * 0.45;
  const fluteThick = h * 0.1;

  for (let f = 0; f < fluteCount; f++) {
    const cx = (f + 0.5) * (w / fluteCount);
    const rg = ctx.createRadialGradient(cx, mid, 4, cx, mid, w / (fluteCount * 1.4));
    rg.addColorStop(0, 'rgba(111, 78, 55, 0.45)');
    rg.addColorStop(1, 'rgba(34, 24, 17, 0.88)');
    ctx.fillStyle = rg;
    ctx.fillRect(f * (w / fluteCount), bandTop, w / fluteCount, bandBot - bandTop);
  }

  ctx.strokeStyle = edgeLight;
  ctx.lineWidth = fluteThick;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  bCtx.strokeStyle = '#e5e5e5';
  bCtx.lineWidth = fluteThick;
  bCtx.beginPath();
  for (let x = -4; x <= w + 4; x += 3) {
    const y = mid + Math.sin((x / w) * Math.PI * 2 * fluteCount) * amp;
    if (x === -4) {
      ctx.moveTo(x, y);
      bCtx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }
  }
  ctx.stroke();
  bCtx.stroke();

  ctx.strokeStyle = 'rgba(222, 226, 223, 0.30)';
  ctx.lineWidth = fluteThick * 0.28;
  ctx.beginPath();
  for (let x = -4; x <= w + 4; x += 3) {
    const y = mid + Math.sin((x / w) * Math.PI * 2 * fluteCount) * amp - fluteThick * 0.16;
    if (x === -4) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const linerH = h * 0.16;
  ctx.fillStyle = edgeLight;
  ctx.fillRect(0, 0, w, linerH);
  ctx.fillRect(0, h - linerH, w, linerH);

  ctx.fillStyle = edgeDark;
  ctx.fillRect(0, linerH - 4, w, 5);
  ctx.fillRect(0, h - linerH - 1, w, 5);

  bCtx.fillStyle = '#f2f2f2';
  bCtx.fillRect(0, 0, w, linerH);
  bCtx.fillRect(0, h - linerH, w, linerH);

  const rand = mulberry32(417);
  for (let i = 0; i < 450; i++) {
    const x = rand() * w;
    const y = rand() > 0.5 ? rand() * linerH : h - rand() * linerH;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(65, 45, 31, 0.22)' : 'rgba(232, 236, 233, 0.2)';
    ctx.fillRect(x, y, 2 + rand() * 5, 1 + rand() * 2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.ClampToEdgeWrapping;
  bump.anisotropy = maxAnisotropy;

  return { map, bump };
}

function drawCardboardBump(w: number, h: number, finish: MaterialFinish, seed: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(seed);

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  const ribSpacing = Math.max(8, Math.round(w / 92));
  for (let x = 0; x < w; x += ribSpacing) {
    const grad = ctx.createLinearGradient(x, 0, x + ribSpacing, 0);
    grad.addColorStop(0, 'rgba(65,65,65,0.55)');
    grad.addColorStop(0.5, 'rgba(190,190,190,0.4)');
    grad.addColorStop(1, 'rgba(65,65,65,0.55)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribSpacing, h);
  }
  for (let i = 0; i < 2000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const c = rand() > 0.5 ? 165 : 95;
    ctx.fillStyle = `rgba(${c},${c},${c},0.22)`;
    ctx.fillRect(x, y, 2 + rand() * 6, 1 + rand() * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function drawPieceLabelAndGuides(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  id: PieceId,
  ink: string,
  accent: string,
  finish: MaterialFinish
) {
  ctx.save();
  if (id === 'base') {
    const cx = w / 2;
    const cy = h / 2;
    const pxPerCm = w / (CONE_RADIUS * 2);

    // Subtle colored border ring on Kraft finish
    if (finish === 'kraft') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(cx, cy, cx - 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp etched construction guide lines showing exact cardboard placement!
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([14, 10]);

    // Triangle full diameter (X axis)
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.stroke();

    // Parabola center line (x = 0)
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    // Hyperbola vertical cut line (x = +35 cm)
    const hx = cx + HYPERBOLA_X * pxPerCm;
    ctx.beginPath();
    ctx.moveTo(hx, 0);
    ctx.lineTo(hx, h);
    ctx.stroke();

    ctx.setLineDash([]);
    // Subtle compass rings every 10 cm
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1.6;
    for (let r = 10; r <= 40; r += 10) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * pxPerCm, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle etched rim tick marks every 15 degrees
    ctx.globalAlpha = 0.26;
    for (let a = 0; a < 360; a += 15) {
      const rad = (a * Math.PI) / 180;
      const inner = (a % 45 === 0 ? 46 : 48) * pxPerCm;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
      ctx.lineTo(cx + Math.cos(rad) * (49.6 * pxPerCm), cy + Math.sin(rad) * (49.6 * pxPerCm));
      ctx.stroke();
    }

    // "Conic Sections" bold typography positioned cleanly in front-left quadrant (matching photos!)
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 84px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Conic', cx - 235, cy + 165);
    ctx.fillText('Sections', cx - 205, cy + 255);

    ctx.globalAlpha = 0.58;
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText('Ø100 cm · R50 cm', cx - 205, cy + 328);

    // Small etched baseline labels
    ctx.globalAlpha = 0.48;
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText('x = 0 cm', cx - 4, cy + 430);
    ctx.fillText('x = +35 cm', hx - 60, cy + 300);
  } else if (id === 'triangle') {
    if (finish === 'kraft') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
    }
    // Crisp vertical cone axis dashed guide
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small horizontal 20cm elevation ticks on left side
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = 1.6;
    for (let cm = 20; cm <= 80; cm += 20) {
      const y = h - (cm / 100) * h;
      ctx.beginPath();
      ctx.moveTo(w * 0.1, y);
      ctx.lineTo(w * 0.48, y);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.86;
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 40px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Cone Axis · 100 cm', w * 0.15, h * 0.905);
    ctx.globalAlpha = 0.56;
    ctx.font = '500 24px "IBM Plex Mono", monospace';
    ctx.fillText('Base 100 cm  ·  Slant 111.8 cm  ·  63.4°', w * 0.15, h * 0.945);
  } else if (id === 'circle') {
    if (finish === 'kraft') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Hairline center crosshair
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 0.92;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 72px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Circle', w * 0.5, h * 0.72);
    ctx.globalAlpha = 0.65;
    ctx.font = '600 32px "IBM Plex Mono", monospace';
    ctx.fillText('Ø28 cm · R14', w * 0.5, h * 0.815);
  } else if (id === 'ellipse') {
    if (finish === 'kraft') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w / 2 - 12, h / 2 - 12, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = ink;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 0.92;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 78px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Ellipse', w * 0.5, h * 0.74);
    ctx.globalAlpha = 0.66;
    ctx.font = '600 30px "IBM Plex Mono", monospace';
    ctx.fillText('73.8 × 58.7 cm · 32.8°', w * 0.5, h * 0.835);
  } else if (id === 'parabola') {
    if (finish === 'kraft') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 18;
      ctx.strokeRect(4, h - 18, w - 8, 18);
    }
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 66px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Parabola', w * 0.57, h * 0.78);
    ctx.globalAlpha = 0.66;
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText('100 × 55.9 cm', w * 0.57, h * 0.865);
  } else if (id === 'hyperbola') {
    if (finish === 'kraft') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 18;
      ctx.strokeRect(4, h - 18, w - 8, 18);
    }
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 68px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Hyperbola', w * 0.56, h * 0.76);
    ctx.globalAlpha = 0.66;
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText('71.4 × 30 cm', w * 0.56, h * 0.855);
  }
  ctx.restore();
}

export function createMaterialBundle(finish: MaterialFinish, maxAnisotropy: number): MaterialBundle {
  const palette = COLOR_PALETTES[finish];
  const texturesToDispose: THREE.Texture[] = [];
  const materialsToDispose: THREE.Material[] = [];

  // Shared corrugated bump map for faces per finish
  const bumpShared = drawCardboardBump(512, 512, finish, finish === 'plywood' ? 501 : 107);
  texturesToDispose.push(bumpShared);

  const pieceIds: PieceId[] = ['base', 'triangle', 'circle', 'ellipse', 'parabola', 'hyperbola'];
  const pieces = {} as Record<PieceId, PieceMaterialPair>;

  pieceIds.forEach((id, idx) => {
    const p = palette[id];
    const texSizeW = id === 'hyperbola' ? 1024 : 1024;
    const texSizeH = id === 'hyperbola' ? 512 : id === 'parabola' ? 768 : id === 'ellipse' ? 768 : 1024;
    const canvas = document.createElement('canvas');
    canvas.width = texSizeW;
    canvas.height = texSizeH;
    const ctx = canvas.getContext('2d')!;

    drawKraftPaperBase(ctx, texSizeW, texSizeH, p.face, finish, 1000 + idx * 73);
    drawPieceLabelAndGuides(ctx, texSizeW, texSizeH, id, p.ink, p.faceAccent, finish);

    const faceMap = new THREE.CanvasTexture(canvas);
    faceMap.colorSpace = THREE.SRGBColorSpace;
    faceMap.anisotropy = maxAnisotropy;
    texturesToDispose.push(faceMap);

    const edgeTex = drawCorrugatedEdgeTexture(p.edgeLight, p.edgeDark, finish, maxAnisotropy);
    texturesToDispose.push(edgeTex.map, edgeTex.bump);

    const faceMat = new THREE.MeshStandardMaterial({
      map: faceMap,
      bumpMap: bumpShared,
      bumpScale: 0.2,
      roughness: 0.9,
      metalness: 0.0,
      envMapIntensity: 0.42,
    });

    const edgeMat = new THREE.MeshStandardMaterial({
      map: edgeTex.map,
      bumpMap: edgeTex.bump,
      bumpScale: 0.42,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.28,
    });

    materialsToDispose.push(faceMat, edgeMat);
    pieces[id] = { face: faceMat, edge: edgeMat };
  });

  // Studio drafting table / architectural mat surface texture
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 1024;
  floorCanvas.height = 1024;
  const fCtx = floorCanvas.getContext('2d')!;
  const rand = mulberry32(2026);
  fCtx.fillStyle = '#e5e7e5';
  fCtx.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 4000; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    fCtx.fillStyle = rand() > 0.5 ? 'rgba(74, 52, 36, 0.025)' : 'rgba(255, 255, 255, 0.045)';
    fCtx.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 4);
  }
  // Subtle crisp 10 cm grid in muted coffee/grey (tile represents 100 cm × 100 cm)
  for (let i = 0; i <= 10; i++) {
    const pos = (i / 10) * 1024;
    fCtx.strokeStyle = i === 0 || i === 10 || i === 5 ? 'rgba(79, 121, 66, 0.16)' : 'rgba(111, 78, 55, 0.075)';
    fCtx.lineWidth = i === 0 || i === 10 ? 2.2 : 1.1;
    fCtx.beginPath();
    fCtx.moveTo(pos, 0);
    fCtx.lineTo(pos, 1024);
    fCtx.stroke();
    fCtx.beginPath();
    fCtx.moveTo(0, pos);
    fCtx.lineTo(1024, pos);
    fCtx.stroke();
  }

  const floorMap = new THREE.CanvasTexture(floorCanvas);
  floorMap.wrapS = THREE.RepeatWrapping;
  floorMap.wrapT = THREE.RepeatWrapping;
  floorMap.repeat.set(6, 6);
  floorMap.colorSpace = THREE.SRGBColorSpace;
  floorMap.anisotropy = maxAnisotropy;
  texturesToDispose.push(floorMap);

  const floorBumpCanvas = document.createElement('canvas');
  floorBumpCanvas.width = 512;
  floorBumpCanvas.height = 512;
  const fbCtx = floorBumpCanvas.getContext('2d')!;
  fbCtx.fillStyle = '#808080';
  fbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3000; i++) {
    const v = 115 + Math.floor(rand() * 26);
    fbCtx.fillStyle = `rgb(${v},${v},${v})`;
    fbCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const floorBump = new THREE.CanvasTexture(floorBumpCanvas);
  floorBump.wrapS = THREE.RepeatWrapping;
  floorBump.wrapT = THREE.RepeatWrapping;
  floorBump.repeat.set(6, 6);
  texturesToDispose.push(floorBump);

  return {
    pieces,
    floorMap,
    floorBump,
    dispose: () => {
      texturesToDispose.forEach((t) => t.dispose());
      materialsToDispose.forEach((m) => m.dispose());
    },
  };
}
