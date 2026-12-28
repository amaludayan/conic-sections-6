import * as THREE from 'three';

export type PieceId = 'base' | 'triangle' | 'circle' | 'ellipse' | 'parabola' | 'hyperbola';

export type MaterialFinish = 'colored' | 'kraft' | 'plywood';

export type DimensionCategory =
  | 'all'
  | 'overall'
  | 'horizontal'
  | 'vertical'
  | 'inclined'
  | 'radial'
  | 'angles'
  | 'off';

export interface PiecePalette {
  face: string;
  faceAccent: string;
  ink: string;
  edgeLight: string;
  edgeDark: string;
  swatch: string;
}

export interface PieceCutRow {
  label: string;
  value: string;
  type: 'horizontal' | 'vertical' | 'inclined' | 'radial' | 'angle' | 'slot' | 'area';
  note?: string;
}

export interface PieceSpec {
  id: PieceId;
  name: string;
  subtitle: string;
  colorName: string;
  swatch: string;
  boundingBoxCm: [number, number]; // [width, height]
  areaCm2: number;
  slotLengthCm: number;
  slotCount: number;
  dihedralAngleDeg: number;
  cutRows: PieceCutRow[];
  assemblyNote: string;
  explodeDir: [number, number, number];
  explodeDist: number;
}

// Primary cone dimensions (cm) — fixed per user spec
export const CONE_DIAMETER = 100;
export const CONE_RADIUS = 50;
export const CONE_HEIGHT = 100;
export const SLANT_HEIGHT = Math.hypot(CONE_RADIUS, CONE_HEIGHT); // 111.8034 cm
export const BASE_ANGLE_RAD = Math.atan2(CONE_HEIGHT, CONE_RADIUS); // 63.4349°
export const BASE_ANGLE_DEG = (BASE_ANGLE_RAD * 180) / Math.PI;
export const HALF_APEX_RAD = Math.atan2(CONE_RADIUS, CONE_HEIGHT); // 26.5651°
export const HALF_APEX_DEG = (HALF_APEX_RAD * 180) / Math.PI;
export const FULL_APEX_DEG = HALF_APEX_DEG * 2; // 53.1301°

export const radiusAtHeight = (y: number): number => CONE_RADIUS * (1 - y / CONE_HEIGHT);
export const slantFromApex = (y: number): number => ((CONE_HEIGHT - y) * SLANT_HEIGHT) / CONE_HEIGHT;
export const slantFromBase = (y: number): number => (y * SLANT_HEIGHT) / CONE_HEIGHT;

// Exact cutting-plane definitions on the Ø100 × 100 cm right circular cone
export const CIRCLE_Y = 72; // D = 28 cm, R = 14 cm
export const CIRCLE_RADIUS = radiusAtHeight(CIRCLE_Y); // 14 cm

export const ELLIPSE_Y_LEFT = 18; // x = -41 cm
export const ELLIPSE_Y_RIGHT = 58; // x = +21 cm
export const ELLIPSE_X_LEFT = -radiusAtHeight(ELLIPSE_Y_LEFT); // -41 cm
export const ELLIPSE_X_RIGHT = radiusAtHeight(ELLIPSE_Y_RIGHT); // +21 cm
export const ELLIPSE_CENTER_X = (ELLIPSE_X_LEFT + ELLIPSE_X_RIGHT) / 2; // -10 cm
export const ELLIPSE_CENTER_Y = (ELLIPSE_Y_LEFT + ELLIPSE_Y_RIGHT) / 2; // 38 cm
export const ELLIPSE_DX = ELLIPSE_X_RIGHT - ELLIPSE_X_LEFT; // 62 cm
export const ELLIPSE_DY = ELLIPSE_Y_RIGHT - ELLIPSE_Y_LEFT; // 40 cm
export const ELLIPSE_MAJOR = Math.hypot(ELLIPSE_DX, ELLIPSE_DY); // 73.7835 cm
export const ELLIPSE_SEMI_MAJOR = ELLIPSE_MAJOR / 2; // 36.8917 cm
export const ELLIPSE_SEMI_MINOR = Math.sqrt(
  radiusAtHeight(ELLIPSE_Y_LEFT) * radiusAtHeight(ELLIPSE_Y_RIGHT)
); // 29.3428 cm
export const ELLIPSE_MINOR = ELLIPSE_SEMI_MINOR * 2; // 58.6856 cm
export const ELLIPSE_ANGLE_RAD = Math.atan2(ELLIPSE_DY, ELLIPSE_DX); // 32.8281°
export const ELLIPSE_ANGLE_DEG = (ELLIPSE_ANGLE_RAD * 180) / Math.PI;

export const PARABOLA_TOP_Y = 50; // x = +25 cm
export const PARABOLA_TOP_X = radiusAtHeight(PARABOLA_TOP_Y); // 25 cm
export const PARABOLA_BOT_X = PARABOLA_TOP_X - 0.5 * PARABOLA_TOP_Y; // 0 cm (center of base)
export const PARABOLA_AXIS_LEN = Math.hypot(PARABOLA_TOP_X - PARABOLA_BOT_X, PARABOLA_TOP_Y); // 55.9017 cm
export const PARABOLA_BASE_HALF = Math.sqrt(CONE_RADIUS * CONE_RADIUS - PARABOLA_BOT_X * PARABOLA_BOT_X); // 50 cm
export const PARABOLA_BASE_WIDTH = PARABOLA_BASE_HALF * 2; // 100 cm

export const HYPERBOLA_X = 35; // vertical plane at x = 35 cm (15 cm from right rim)
export const HYPERBOLA_HEIGHT = 2 * (CONE_RADIUS - HYPERBOLA_X); // 30 cm
export const HYPERBOLA_BASE_HALF = Math.sqrt(CONE_RADIUS * CONE_RADIUS - HYPERBOLA_X * HYPERBOLA_X); // 35.7071 cm
export const HYPERBOLA_BASE_WIDTH = HYPERBOLA_BASE_HALF * 2; // 71.4143 cm

export const COLOR_PALETTES: Record<MaterialFinish, Record<PieceId, PiecePalette>> = {
  // Combination 1 (Default): Classic Trio — Light Grey base & ellipse, Coffee Brown triangle & hyperbola, Fern Green circle & parabola
  colored: {
    base: {
      face: '#d2d5d3',
      faceAccent: '#b0b5b2',
      ink: '#4a3424',
      edgeLight: '#bfc3c0',
      edgeDark: '#563b29',
      swatch: '#d2d5d3',
    },
    triangle: {
      face: '#6f4e37',
      faceAccent: '#563b29',
      ink: '#e7e9e7',
      edgeLight: '#c7cac8',
      edgeDark: '#473021',
      swatch: '#6f4e37',
    },
    circle: {
      face: '#4f7942',
      faceAccent: '#3d6033',
      ink: '#eef0ed',
      edgeLight: '#c7cac8',
      edgeDark: '#3d6033',
      swatch: '#4f7942',
    },
    ellipse: {
      face: '#d2d5d3',
      faceAccent: '#b0b5b2',
      ink: '#4a3424',
      edgeLight: '#bfc3c0',
      edgeDark: '#563b29',
      swatch: '#d2d5d3',
    },
    parabola: {
      face: '#4f7942',
      faceAccent: '#3d6033',
      ink: '#eef0ed',
      edgeLight: '#c7cac8',
      edgeDark: '#3d6033',
      swatch: '#4f7942',
    },
    hyperbola: {
      face: '#6f4e37',
      faceAccent: '#563b29',
      ink: '#e7e9e7',
      edgeLight: '#c7cac8',
      edgeDark: '#473021',
      swatch: '#6f4e37',
    },
  },
  // Combination 2: Botanical Spine — Coffee Brown base & circle, Light Grey triangle & parabola, Fern Green ellipse & hyperbola
  kraft: {
    base: {
      face: '#6f4e37',
      faceAccent: '#563b29',
      ink: '#e7e9e7',
      edgeLight: '#c7cac8',
      edgeDark: '#473021',
      swatch: '#6f4e37',
    },
    triangle: {
      face: '#d2d5d3',
      faceAccent: '#b0b5b2',
      ink: '#4a3424',
      edgeLight: '#bfc3c0',
      edgeDark: '#563b29',
      swatch: '#d2d5d3',
    },
    circle: {
      face: '#6f4e37',
      faceAccent: '#563b29',
      ink: '#e7e9e7',
      edgeLight: '#c7cac8',
      edgeDark: '#473021',
      swatch: '#6f4e37',
    },
    ellipse: {
      face: '#4f7942',
      faceAccent: '#3d6033',
      ink: '#eef0ed',
      edgeLight: '#c7cac8',
      edgeDark: '#3d6033',
      swatch: '#4f7942',
    },
    parabola: {
      face: '#d2d5d3',
      faceAccent: '#b0b5b2',
      ink: '#4a3424',
      edgeLight: '#bfc3c0',
      edgeDark: '#563b29',
      swatch: '#d2d5d3',
    },
    hyperbola: {
      face: '#4f7942',
      faceAccent: '#3d6033',
      ink: '#eef0ed',
      edgeLight: '#c7cac8',
      edgeDark: '#3d6033',
      swatch: '#4f7942',
    },
  },
  // Combination 3: Fern Foundation — Fern Green base & ellipse, Light Grey triangle & hyperbola, Coffee Brown circle & parabola
  plywood: {
    base: {
      face: '#4f7942',
      faceAccent: '#3d6033',
      ink: '#eef0ed',
      edgeLight: '#c7cac8',
      edgeDark: '#3d6033',
      swatch: '#4f7942',
    },
    triangle: {
      face: '#d2d5d3',
      faceAccent: '#b0b5b2',
      ink: '#4a3424',
      edgeLight: '#bfc3c0',
      edgeDark: '#563b29',
      swatch: '#d2d5d3',
    },
    circle: {
      face: '#6f4e37',
      faceAccent: '#563b29',
      ink: '#e7e9e7',
      edgeLight: '#c7cac8',
      edgeDark: '#473021',
      swatch: '#6f4e37',
    },
    ellipse: {
      face: '#4f7942',
      faceAccent: '#3d6033',
      ink: '#eef0ed',
      edgeLight: '#c7cac8',
      edgeDark: '#3d6033',
      swatch: '#4f7942',
    },
    parabola: {
      face: '#6f4e37',
      faceAccent: '#563b29',
      ink: '#e7e9e7',
      edgeLight: '#c7cac8',
      edgeDark: '#473021',
      swatch: '#6f4e37',
    },
    hyperbola: {
      face: '#d2d5d3',
      faceAccent: '#b0b5b2',
      ink: '#4a3424',
      edgeLight: '#bfc3c0',
      edgeDark: '#563b29',
      swatch: '#d2d5d3',
    },
  },
};

function swatchColorName(hex: string): string {
  if (hex === '#4f7942') return 'Fern Green';
  if (hex === '#6f4e37') return 'Coffee Brown';
  return 'Light Grey';
}

export interface TriangleSlot {
  id: Exclude<PieceId, 'base' | 'triangle'>;
  entry: [number, number]; // lower y on right slant edge
  exit: [number, number]; // upper y on right slant edge
  innerA: [number, number]; // bottom corner matching entry wall
  innerB: [number, number]; // bottom corner matching exit wall
  centerMouth: [number, number];
  centerMid: [number, number];
  depthCm: number;
  dirInward: [number, number];
}

function buildRightEdgeSlot(
  id: Exclude<PieceId, 'base' | 'triangle'>,
  mouth: [number, number],
  dirInward: [number, number],
  depthCm: number,
  slotWidthCm: number
): TriangleSlot {
  const len = Math.hypot(dirInward[0], dirInward[1]);
  const dx = dirInward[0] / len;
  const dy = dirInward[1] / len;
  const nx = -dy;
  const ny = dx;
  const hw = slotWidthCm / 2;

  // Intersect ray (mouth ± hw*n) + s*d with right slant edge: 2x + y = 100
  const denom = 2 * dx + dy;
  const sPlus = (-hw * (2 * nx + ny)) / denom;
  const sMinus = (hw * (2 * nx + ny)) / denom;

  const pPlusEdge: [number, number] = [
    mouth[0] + hw * nx + sPlus * dx,
    mouth[1] + hw * ny + sPlus * dy,
  ];
  const pMinusEdge: [number, number] = [
    mouth[0] - hw * nx + sMinus * dx,
    mouth[1] - hw * ny + sMinus * dy,
  ];
  const pPlusInner: [number, number] = [
    mouth[0] + hw * nx + depthCm * dx,
    mouth[1] + hw * ny + depthCm * dy,
  ];
  const pMinusInner: [number, number] = [
    mouth[0] - hw * nx + depthCm * dx,
    mouth[1] - hw * ny + depthCm * dy,
  ];

  // Order strictly by ascending y along the right slant edge (CCW around triangle)
  if (pPlusEdge[1] < pMinusEdge[1]) {
    return {
      id,
      entry: pPlusEdge,
      exit: pMinusEdge,
      innerA: pPlusInner,
      innerB: pMinusInner,
      centerMouth: mouth,
      centerMid: [mouth[0] + depthCm * dx, mouth[1] + depthCm * dy],
      depthCm,
      dirInward: [dx, dy],
    };
  }
  return {
    id,
    entry: pMinusEdge,
    exit: pPlusEdge,
    innerA: pMinusInner,
    innerB: pPlusInner,
    centerMouth: mouth,
    centerMid: [mouth[0] + depthCm * dx, mouth[1] + depthCm * dy],
    depthCm,
    dirInward: [dx, dy],
  };
}

export function getTriangleSlots(slotWidthCm: number): TriangleSlot[] {
  return [
    buildRightEdgeSlot('hyperbola', [HYPERBOLA_X, HYPERBOLA_HEIGHT], [0, -1], HYPERBOLA_HEIGHT / 2, slotWidthCm),
    buildRightEdgeSlot(
      'parabola',
      [PARABOLA_TOP_X, PARABOLA_TOP_Y],
      [PARABOLA_BOT_X - PARABOLA_TOP_X, -PARABOLA_TOP_Y],
      PARABOLA_AXIS_LEN / 2,
      slotWidthCm
    ),
    buildRightEdgeSlot(
      'ellipse',
      [ELLIPSE_X_RIGHT, ELLIPSE_Y_RIGHT],
      [ELLIPSE_X_LEFT - ELLIPSE_X_RIGHT, ELLIPSE_Y_LEFT - ELLIPSE_Y_RIGHT],
      ELLIPSE_SEMI_MAJOR,
      slotWidthCm
    ),
    buildRightEdgeSlot('circle', [CIRCLE_RADIUS, CIRCLE_Y], [-1, 0], CIRCLE_RADIUS, slotWidthCm),
  ];
}

// ---------------------------------------------------------------------------
// Exact 2D Three.js Shapes (in cm) for ExtrudeGeometry
// ---------------------------------------------------------------------------

export function createBaseShape(): THREE.Shape {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, CONE_RADIUS, 0, Math.PI * 2, false);
  return shape;
}

export function createTriangleShape(slotWidthCm: number): THREE.Shape {
  const slots = getTriangleSlots(slotWidthCm);
  const shape = new THREE.Shape();
  shape.moveTo(-CONE_RADIUS, 0);
  shape.lineTo(CONE_RADIUS, 0);

  for (const s of slots) {
    shape.lineTo(s.entry[0], s.entry[1]);
    shape.lineTo(s.innerA[0], s.innerA[1]);
    shape.lineTo(s.innerB[0], s.innerB[1]);
    shape.lineTo(s.exit[0], s.exit[1]);
  }

  shape.lineTo(0, CONE_HEIGHT);
  shape.closePath();
  return shape;
}

export function createCircleShape(slotWidthCm: number): THREE.Shape {
  const r = CIRCLE_RADIUS;
  const hw = Math.min(slotWidthCm / 2, r * 0.45);
  const startAngle = Math.asin(hw / r);
  const shape = new THREE.Shape();

  // Start at bottom of slot mouth on the LEFT edge (-x), sweep CCW around to top of slot mouth
  const mouthX = -Math.sqrt(r * r - hw * hw);
  shape.moveTo(0, -hw);
  shape.lineTo(mouthX, -hw);
  // Arc CCW from (π + startAngle) -> 2π -> (π - startAngle)
  const segs = 96;
  const a0 = Math.PI + startAngle;
  const a1 = Math.PI * 3 - startAngle;
  for (let i = 1; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs;
    shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.lineTo(0, hw);
  shape.closePath();
  return shape;
}

export function createEllipseShape(slotWidthCm: number): THREE.Shape {
  const a = ELLIPSE_SEMI_MAJOR;
  const b = ELLIPSE_SEMI_MINOR;
  const hw = Math.min(slotWidthCm / 2, b * 0.45);
  const sinPhi = hw / b;
  const startAngle = Math.asin(sinPhi);
  const mouthX = -a * Math.sqrt(1 - sinPhi * sinPhi);

  const shape = new THREE.Shape();
  shape.moveTo(0, -hw);
  shape.lineTo(mouthX, -hw);
  const segs = 112;
  const a0 = Math.PI + startAngle;
  const a1 = Math.PI * 3 - startAngle;
  for (let i = 1; i <= segs; i++) {
    const t = a0 + ((a1 - a0) * i) / segs;
    shape.lineTo(Math.cos(t) * a, Math.sin(t) * b);
  }
  shape.lineTo(0, hw);
  shape.closePath();
  return shape;
}

export function parabolaY(u: number): number {
  const norm = u / PARABOLA_BASE_HALF;
  return PARABOLA_AXIS_LEN * (1 - norm * norm);
}

export function createParabolaShape(slotWidthCm: number): THREE.Shape {
  const hw = Math.min(slotWidthCm / 2, PARABOLA_BASE_HALF * 0.4);
  const slotH = PARABOLA_AXIS_LEN / 2;
  const shape = new THREE.Shape();

  // Bottom-left to slot-left edge
  shape.moveTo(-PARABOLA_BASE_HALF, 0);
  shape.lineTo(-hw, 0);
  shape.lineTo(-hw, slotH);
  shape.lineTo(hw, slotH);
  shape.lineTo(hw, 0);
  shape.lineTo(PARABOLA_BASE_HALF, 0);

  // Parabolic arc back from right base to left base
  const segs = 96;
  for (let i = 1; i <= segs; i++) {
    const u = PARABOLA_BASE_HALF - (2 * PARABOLA_BASE_HALF * i) / segs;
    shape.lineTo(u, parabolaY(u));
  }
  shape.closePath();
  return shape;
}

export function hyperbolaY(u: number): number {
  const val = Math.sqrt(HYPERBOLA_X * HYPERBOLA_X + u * u);
  return Math.max(0, 2 * (CONE_RADIUS - val));
}

export function createHyperbolaShape(slotWidthCm: number): THREE.Shape {
  const hw = Math.min(slotWidthCm / 2, HYPERBOLA_BASE_HALF * 0.4);
  const slotH = HYPERBOLA_HEIGHT / 2;
  const shape = new THREE.Shape();

  shape.moveTo(-HYPERBOLA_BASE_HALF, 0);
  shape.lineTo(-hw, 0);
  shape.lineTo(-hw, slotH);
  shape.lineTo(hw, slotH);
  shape.lineTo(hw, 0);
  shape.lineTo(HYPERBOLA_BASE_HALF, 0);

  const segs = 96;
  for (let i = 1; i <= segs; i++) {
    const u = HYPERBOLA_BASE_HALF - (2 * HYPERBOLA_BASE_HALF * i) / segs;
    shape.lineTo(u, hyperbolaY(u));
  }
  shape.closePath();
  return shape;
}

// ---------------------------------------------------------------------------
// Complete normalized UVs for face texture mapping (0..1 across exact bounds)
// ---------------------------------------------------------------------------
export function normalizeExtrudeFaceUVs(
  geo: THREE.ExtrudeGeometry,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  edgePerimeterScale = 0.08
): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const w = maxX - minX || 1;
  const h = maxY - minY || 1;

  for (let i = 0; i < pos.count; i++) {
    const nz = norm.getZ(i);
    if (Math.abs(nz) > 0.7) {
      // Front/back face — exact normalized UV for printed graphics
      const x = pos.getX(i);
      const y = pos.getY(i);
      const u = (x - minX) / w;
      const v = (y - minY) / h;
      uv.setXY(i, nz > 0 ? u : 1 - u, v);
    } else {
      // Side wall (corrugated cut edge) — v spans thickness [0..1], u repeats flutes smoothly
      const z = pos.getZ(i);
      const curU = uv.getX(i);
      const curV = uv.getY(i);
      // ExtrudeGeometry stores depth in U or V; inspect which coordinate tracks Z across side faces
      // Use direct geometric Z normalized over [minZ, maxZ] and perimeter along X/Y
      uv.setXY(i, (curU + curV) * edgePerimeterScale, z);
    }
  }
  uv.needsUpdate = true;
}

export function applyCorrugatedEdgeUVs(
  geo: THREE.ExtrudeGeometry,
  thicknessCm: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  fluteLengthCm = 1.6
): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const w = maxX - minX || 1;
  const h = maxY - minY || 1;
  const halfT = thicknessCm / 2;

  for (let i = 0; i < pos.count; i++) {
    const nz = norm.getZ(i);
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (Math.abs(nz) > 0.7) {
      const u = (x - minX) / w;
      const v = (y - minY) / h;
      uv.setXY(i, nz > 0 ? u : 1 - u, v);
    } else {
      // Side face: map z from [-halfT, +halfT] -> V [0..1] for liner-flute-liner sandwich!
      const v = (z + halfT) / (thicknessCm || 1);
      // Choose dominant tangent axis for continuous flute repeat U
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const coord = nx > ny ? y : x;
      const u = coord / fluteLengthCm;
      uv.setXY(i, u, Math.max(0, Math.min(1, v)));
    }
  }
  uv.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// Complete Piece Fabrication Specifications (live-recomputed with thickness)
// ---------------------------------------------------------------------------

export function getPieceSpecs(
  thicknessMm: number,
  kerfMm: number,
  finish: MaterialFinish = 'colored'
): Record<PieceId, PieceSpec> {
  const tCm = thicknessMm / 10;
  const slotW = (thicknessMm + kerfMm) / 10;
  const slotStr = `${(thicknessMm + kerfMm).toFixed(1)} mm (${slotW.toFixed(2)} cm)`;
  const pal = COLOR_PALETTES[finish];

  // Approximate polygon areas (cm²)
  const baseArea = Math.PI * CONE_RADIUS * CONE_RADIUS;
  const triArea = 0.5 * CONE_DIAMETER * CONE_HEIGHT - (14 + 36.89 + 27.95 + 15) * slotW;
  const circleArea = Math.PI * CIRCLE_RADIUS * CIRCLE_RADIUS - CIRCLE_RADIUS * slotW;
  const ellipseArea = Math.PI * ELLIPSE_SEMI_MAJOR * ELLIPSE_SEMI_MINOR - ELLIPSE_SEMI_MAJOR * slotW;
  const parabolaArea = (2 / 3) * PARABOLA_BASE_WIDTH * PARABOLA_AXIS_LEN - (PARABOLA_AXIS_LEN / 2) * slotW;
  let hypArea = 0;
  const steps = 200;
  const du = HYPERBOLA_BASE_WIDTH / steps;
  for (let i = 0; i < steps; i++) {
    const u = -HYPERBOLA_BASE_HALF + (i + 0.5) * du;
    hypArea += hyperbolaY(u) * du;
  }
  hypArea -= (HYPERBOLA_HEIGHT / 2) * slotW;

  return {
    base: {
      id: 'base',
      name: 'Base Disc',
      subtitle: 'Horizontal foundation plate',
      colorName: swatchColorName(pal.base.swatch),
      swatch: pal.base.swatch,
      boundingBoxCm: [100, 100],
      areaCm2: baseArea,
      slotLengthCm: 0,
      slotCount: 0,
      dihedralAngleDeg: 0,
      explodeDir: [0, -1, 0],
      explodeDist: 28,
      assemblyNote:
        'Lay flat on table. Mark center (0, 0), full X-diameter for Triangle, perpendicular center line (x = 0) for Parabola, and line x = +35.0 cm (15.0 cm inside right rim) for Hyperbola.',
      cutRows: [
        { label: 'Diameter (Ø)', value: '100.0 cm', type: 'radial' },
        { label: 'Radius (R)', value: '50.0 cm', type: 'radial' },
        { label: 'Circumference', value: '314.2 cm', type: 'radial' },
        { label: 'Board Thickness (t)', value: `${thicknessMm.toFixed(1)} mm (${tCm.toFixed(2)} cm)`, type: 'vertical' },
        { label: 'Triangle Baseline', value: 'Full diameter, x = -50 to +50 cm', type: 'horizontal' },
        { label: 'Parabola Baseline', value: 'x = 0.0 cm (chord 100.0 cm)', type: 'horizontal' },
        { label: 'Hyperbola Baseline', value: 'x = +35.0 cm (chord 71.4 cm)', type: 'horizontal' },
        { label: 'Net Board Area', value: `${baseArea.toFixed(0)} cm²`, type: 'area' },
      ],
    },
    triangle: {
      id: 'triangle',
      name: 'Central Triangle',
      subtitle: 'Axial cone spine · 4 right-edge slots',
      colorName: swatchColorName(pal.triangle.swatch),
      swatch: pal.triangle.swatch,
      boundingBoxCm: [100, 100],
      areaCm2: triArea,
      slotLengthCm: 93.84,
      slotCount: 4,
      dihedralAngleDeg: 90,
      explodeDir: [0, 1, 0],
      explodeDist: 38,
      assemblyNote:
        'Stands vertically (90°) across the full diameter of the Base Disc. All 4 slots enter from the RIGHT slant edge toward their midpoints; leave solid left slant edge uncut.',
      cutRows: [
        { label: 'Base Width (Horizontal)', value: '100.0 cm', type: 'horizontal' },
        { label: 'Vertical Height (Apex)', value: '100.0 cm', type: 'vertical' },
        { label: 'Slant Edges (Both)', value: '111.80 cm', type: 'inclined' },
        { label: 'Base Inclination Angle', value: '63.43°', type: 'angle' },
        { label: 'Apex Angle (Full / Half)', value: '53.13° / 26.57°', type: 'angle' },
        { label: 'All Slot Widths', value: slotStr, type: 'slot' },
        { label: 'Slot 1 · Circle (from Apex)', value: '31.30 cm down · len 14.00 cm · 0.0°', type: 'slot' },
        { label: 'Slot 2 · Ellipse (from Apex)', value: '46.96 cm down · len 36.89 cm · 32.8°', type: 'slot' },
        { label: 'Slot 3 · Parabola (from Apex)', value: '55.90 cm down · len 27.95 cm · 63.4°', type: 'slot' },
        { label: 'Slot 4 · Hyperbola (from Apex)', value: '78.26 cm down · len 15.00 cm · 90.0°', type: 'slot' },
        { label: 'Right-Edge Gaps (A→C→E→P→H→B)', value: '31.3 / 15.7 / 8.9 / 22.4 / 33.5 cm', type: 'inclined' },
        { label: 'Net Board Area', value: `${triArea.toFixed(0)} cm²`, type: 'area' },
      ],
    },
    circle: {
      id: 'circle',
      name: 'Circle',
      subtitle: 'Horizontal conic cut at y = 72 cm',
      colorName: swatchColorName(pal.circle.swatch),
      swatch: pal.circle.swatch,
      boundingBoxCm: [28, 28],
      areaCm2: circleArea,
      slotLengthCm: CIRCLE_RADIUS,
      slotCount: 1,
      dihedralAngleDeg: 90,
      explodeDir: [1, 0, 0],
      explodeDist: 44,
      assemblyNote:
        'Slide horizontally from the right into Triangle Slot 1 (y = 72.0 cm from base). The slot faces left (-X) and seats tightly at the cone centerline.',
      cutRows: [
        { label: 'Diameter (Ø)', value: '28.00 cm', type: 'radial' },
        { label: 'Radius (R)', value: '14.00 cm', type: 'radial' },
        { label: 'Height from Base', value: '72.00 cm', type: 'vertical' },
        { label: 'Distance Down from Apex', value: '28.00 cm vertical · 31.30 cm slant', type: 'inclined' },
        { label: 'Plane Angle (from Base)', value: '0.00° (Horizontal)', type: 'angle' },
        { label: 'Slot (Left Edge → Center)', value: `Len 14.00 cm × W ${slotStr}`, type: 'slot' },
        { label: 'Net Board Area', value: `${circleArea.toFixed(0)} cm²`, type: 'area' },
      ],
    },
    ellipse: {
      id: 'ellipse',
      name: 'Ellipse',
      subtitle: 'Inclined cut · 32.83° from horizontal',
      colorName: swatchColorName(pal.ellipse.swatch),
      swatch: pal.ellipse.swatch,
      boundingBoxCm: [ELLIPSE_MAJOR, ELLIPSE_MINOR],
      areaCm2: ellipseArea,
      slotLengthCm: ELLIPSE_SEMI_MAJOR,
      slotCount: 1,
      dihedralAngleDeg: 90,
      explodeDir: [Math.cos(ELLIPSE_ANGLE_RAD), Math.sin(ELLIPSE_ANGLE_RAD), 0],
      explodeDist: 52,
      assemblyNote:
        'Slide diagonally up-right/down-left into Triangle Slot 2. Low left tip touches left slant edge at height 18.0 cm; high right tip touches right slant edge at height 58.0 cm.',
      cutRows: [
        { label: 'Major Axis (2a)', value: '73.78 cm', type: 'inclined' },
        { label: 'Semi-Major Axis (a)', value: '36.89 cm', type: 'radial' },
        { label: 'Minor Axis (2b)', value: '58.69 cm', type: 'horizontal' },
        { label: 'Semi-Minor Axis (b)', value: '29.34 cm', type: 'radial' },
        { label: 'Horizontal Span (Δx)', value: '62.00 cm (-41 to +21 cm)', type: 'horizontal' },
        { label: 'Vertical Rise (Δy)', value: '40.00 cm (18 to 58 cm)', type: 'vertical' },
        { label: 'Tilt Angle (from Base)', value: '32.83°', type: 'angle' },
        { label: 'Left Tip Slant from Base', value: '20.12 cm', type: 'inclined' },
        { label: 'Right Tip Slant from Apex', value: '46.96 cm (64.85 cm from base)', type: 'inclined' },
        { label: 'Slot (Left Tip → Center)', value: `Len 36.89 cm × W ${slotStr}`, type: 'slot' },
        { label: 'Net Board Area', value: `${ellipseArea.toFixed(0)} cm²`, type: 'area' },
      ],
    },
    parabola: {
      id: 'parabola',
      name: 'Parabola',
      subtitle: 'Parallel to left slant · 63.43° tilt',
      colorName: swatchColorName(pal.parabola.swatch),
      swatch: pal.parabola.swatch,
      boundingBoxCm: [PARABOLA_BASE_WIDTH, PARABOLA_AXIS_LEN],
      areaCm2: parabolaArea,
      slotLengthCm: PARABOLA_AXIS_LEN / 2,
      slotCount: 1,
      dihedralAngleDeg: 90,
      explodeDir: [Math.sin(HALF_APEX_RAD), Math.cos(HALF_APEX_RAD), 0],
      explodeDist: 56,
      assemblyNote:
        'Slide downward at 63.4° into Triangle Slot 3 so the flat 100 cm bottom edge rests across the center line of the Base Disc (x = 0). Optional: bevel bottom edge at 63.4° for flush seating.',
      cutRows: [
        { label: 'Base Width (Flat Edge)', value: '100.00 cm (±50.00 cm)', type: 'horizontal' },
        { label: 'Inclined Axis Length (Vertex)', value: '55.90 cm', type: 'inclined' },
        { label: 'Vertex Vertical Height', value: '50.00 cm (x = +25.00 cm)', type: 'vertical' },
        { label: 'Base Horizontal Position', value: 'x = 0.00 cm (Exact center)', type: 'horizontal' },
        { label: 'Plane Angle (from Base)', value: '63.43° (Parallel to left cone wall)', type: 'angle' },
        { label: 'Vertex Slant from Apex / Base', value: '55.90 cm / 55.90 cm (Midpoint)', type: 'inclined' },
        { label: 'Curve Equation', value: 'v = 55.90 × (1 − (u / 50)²)', type: 'radial' },
        { label: 'Slot (Bottom Center → Mid)', value: `Len 27.95 cm × W ${slotStr}`, type: 'slot' },
        { label: 'Net Board Area', value: `${parabolaArea.toFixed(0)} cm²`, type: 'area' },
      ],
    },
    hyperbola: {
      id: 'hyperbola',
      name: 'Hyperbola',
      subtitle: 'Vertical cut at x = +35 cm',
      colorName: swatchColorName(pal.hyperbola.swatch),
      swatch: pal.hyperbola.swatch,
      boundingBoxCm: [HYPERBOLA_BASE_WIDTH, HYPERBOLA_HEIGHT],
      areaCm2: hypArea,
      slotLengthCm: HYPERBOLA_HEIGHT / 2,
      slotCount: 1,
      dihedralAngleDeg: 90,
      explodeDir: [0, 1, 0],
      explodeDist: 44,
      assemblyNote:
        'Slide straight down vertically (90°) into Triangle Slot 4. Flat bottom edge sits at x = +35.0 cm from the Base Disc center (15.0 cm inside the right rim).',
      cutRows: [
        { label: 'Base Width (Flat Edge)', value: '71.41 cm (±35.71 cm)', type: 'horizontal' },
        { label: 'Vertical Peak Height', value: '30.00 cm', type: 'vertical' },
        { label: 'Offset from Cone Center', value: '35.00 cm (+X)', type: 'horizontal' },
        { label: 'Offset from Right Rim', value: '15.00 cm inward', type: 'horizontal' },
        { label: 'Plane Angle (from Base)', value: '90.00° (Vertical)', type: 'angle' },
        { label: 'Peak Slant from Apex / Base', value: '78.26 cm / 33.54 cm', type: 'inclined' },
        { label: 'Curve Equation', value: 'v = 2 × (50 − √(35² + u²))', type: 'radial' },
        { label: 'Slot (Bottom Center → Mid)', value: `Len 15.00 cm × W ${slotStr}`, type: 'slot' },
        { label: 'Net Board Area', value: `${hypArea.toFixed(0)} cm²`, type: 'area' },
      ],
    },
  };
}

// Offset table for curve plotting on cardboard (every 10 cm or key stations)
export const PARABOLA_PLOT_POINTS: Array<{ u: number; v: number }> = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50].map(
  (u) => ({ u, v: parabolaY(u) })
);

export const HYPERBOLA_PLOT_POINTS: Array<{ u: number; v: number }> = [
  0, 5, 10, 15, 20, 25, 30, HYPERBOLA_BASE_HALF,
].map((u) => ({ u, v: hyperbolaY(u) }));

// ---------------------------------------------------------------------------
// 1:1 Scale Printable SVG Blueprint Generator (units in cm -> mm)
// ---------------------------------------------------------------------------
export function buildFullBlueprintSVG(thicknessMm: number, kerfMm: number): string {
  const slotW = (thicknessMm + kerfMm) / 10;
  const slots = getTriangleSlots(slotW);

  const fmt = (n: number) => n.toFixed(2);
  const poly = (pts: [number, number][], ox: number, oy: number, flipY = true) =>
    pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${fmt(ox + p[0])} ${fmt(flipY ? oy - p[1] : oy + p[1])}`)
      .join(' ') + ' Z';

  // Sheet layout in cm (235 cm × 215 cm full scale)
  const W = 235;
  const H = 215;

  // 1. Base Disc centered at (58, 58)
  const baseX = 58, baseY = 58;
  // 2. Triangle base at (172, 108)
  const triX = 172, triY = 108;
  const triPts: [number, number][] = [
    [-CONE_RADIUS, 0],
    [CONE_RADIUS, 0],
  ];
  for (const s of slots) {
    triPts.push(s.entry, s.innerA, s.innerB, s.exit);
  }
  triPts.push([0, CONE_HEIGHT]);

  // 3. Circle centered at (30, 140)
  const cirX = 30, cirY = 140;
  const cirShape = createCircleShape(slotW).getPoints(96).map((v) => [v.x, v.y] as [number, number]);

  // 4. Ellipse centered at (96, 152)
  const ellX = 96, ellY = 152;
  const ellShape = createEllipseShape(slotW).getPoints(104).map((v) => [v.x, v.y] as [number, number]);

  // 5. Parabola base centered at (62, 208)
  const parX = 62, parY = 208;
  const parShape = createParabolaShape(slotW).getPoints(96).map((v) => [v.x, v.y] as [number, number]);

  // 6. Hyperbola base centered at (185, 185)
  const hypX = 185, hypY = 185;
  const hypShape = createHyperbolaShape(slotW).getPoints(96).map((v) => [v.x, v.y] as [number, number]);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}cm" height="${H}cm" viewBox="0 0 ${W} ${H}">
  <style>
    .cut { fill: none; stroke: #4a3424; stroke-width: 0.28; }
    .guide { fill: none; stroke: #8f9491; stroke-width: 0.16; stroke-dasharray: 1.5 1.2; }
    .dim { fill: #4a3424; font-family: Arial, sans-serif; font-size: 2.8px; }
    .title { fill: #4f7942; font-family: Arial, sans-serif; font-size: 4px; font-weight: bold; }
    .sub { fill: #6f4e37; font-family: Arial, sans-serif; font-size: 2.2px; }
  </style>
  <rect width="${W}" height="${H}" fill="#f4f5f4"/>
  <text x="6" y="7" class="title">CONIC SECTIONS — 1:1 CUTTING BLUEPRINT (Ø100 × 100 cm Cone)</text>
  <text x="6" y="11" class="sub">Board thickness: ${thicknessMm.toFixed(1)} mm · Slot width (with ${kerfMm.toFixed(1)} mm kerf): ${(thicknessMm + kerfMm).toFixed(1)} mm · Units: cm (1:1 scale)</text>

  <!-- 1. Base Disc -->
  <circle cx="${baseX}" cy="${baseY}" r="${CONE_RADIUS}" class="cut" stroke="#4f7942"/>
  <line x1="${baseX - 50}" y1="${baseY}" x2="${baseX + 50}" y2="${baseY}" class="guide"/>
  <line x1="${baseX}" y1="${baseY - 50}" x2="${baseX}" y2="${baseY + 50}" class="guide"/>
  <line x1="${baseX + HYPERBOLA_X}" y1="${baseY - HYPERBOLA_BASE_HALF}" x2="${baseX + HYPERBOLA_X}" y2="${baseY + HYPERBOLA_BASE_HALF}" class="guide"/>
  <text x="${baseX}" y="${baseY - 3}" text-anchor="middle" class="title">BASE DISC</text>
  <text x="${baseX}" y="${baseY + 2}" text-anchor="middle" class="dim">Ø 100.0 cm (R = 50.0 cm)</text>
  <text x="${baseX + HYPERBOLA_X}" y="${baseY + 4}" text-anchor="middle" class="sub" transform="rotate(-90 ${baseX + HYPERBOLA_X} ${baseY + 4})">Hyperbola x=+35</text>

  <!-- 2. Central Triangle -->
  <path d="${poly(triPts, triX, triY)}" class="cut"/>
  <line x1="${triX}" y1="${triY}" x2="${triX}" y2="${triY - 100}" class="guide"/>
  <text x="${triX - 8}" y="${triY - 12}" text-anchor="middle" class="title">TRIANGLE</text>
  <text x="${triX - 8}" y="${triY - 8}" text-anchor="middle" class="dim">100 × 100 cm · Slant 111.80 cm</text>
  <text x="${triX - 8}" y="${triY - 4.5}" text-anchor="middle" class="sub">Slot width: ${(thicknessMm + kerfMm).toFixed(1)} mm</text>

  <!-- 3. Circle -->
  <path d="${poly(cirShape, cirX, cirY)}" class="cut"/>
  <text x="${cirX + 2}" y="${cirY + 7}" text-anchor="middle" class="title">CIRCLE</text>
  <text x="${cirX + 2}" y="${cirY + 10.5}" text-anchor="middle" class="dim">Ø28.0 cm</text>

  <!-- 4. Ellipse -->
  <path d="${poly(ellShape, ellX, ellY)}" class="cut"/>
  <text x="${ellX + 4}" y="${ellY + 12}" text-anchor="middle" class="title">ELLIPSE</text>
  <text x="${ellX + 4}" y="${ellY + 16}" text-anchor="middle" class="dim">73.78 × 58.69 cm</text>

  <!-- 5. Parabola -->
  <path d="${poly(parShape, parX, parY)}" class="cut"/>
  <text x="${parX + 22}" y="${parY - 12}" text-anchor="middle" class="title">PARABOLA</text>
  <text x="${parX + 22}" y="${parY - 8}" text-anchor="middle" class="dim">100.0 × 55.90 cm</text>

  <!-- 6. Hyperbola -->
  <path d="${poly(hypShape, hypX, hypY)}" class="cut"/>
  <text x="${hypX + 18}" y="${hypY - 6}" text-anchor="middle" class="title">HYPERBOLA</text>
  <text x="${hypX + 18}" y="${hypY - 2.5}" text-anchor="middle" class="dim">71.41 × 30.00 cm</text>
</svg>`;
}
