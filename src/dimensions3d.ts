import * as THREE from 'three';
import {
  BASE_ANGLE_DEG,
  BASE_ANGLE_RAD,
  CIRCLE_RADIUS,
  CIRCLE_Y,
  CONE_HEIGHT,
  CONE_RADIUS,
  DimensionCategory,
  ELLIPSE_ANGLE_DEG,
  ELLIPSE_ANGLE_RAD,
  ELLIPSE_CENTER_X,
  ELLIPSE_CENTER_Y,
  ELLIPSE_DX,
  ELLIPSE_DY,
  ELLIPSE_MAJOR,
  ELLIPSE_MINOR,
  ELLIPSE_SEMI_MAJOR,
  ELLIPSE_SEMI_MINOR,
  ELLIPSE_X_LEFT,
  ELLIPSE_X_RIGHT,
  ELLIPSE_Y_LEFT,
  ELLIPSE_Y_RIGHT,
  HALF_APEX_DEG,
  HALF_APEX_RAD,
  HYPERBOLA_BASE_HALF,
  HYPERBOLA_BASE_WIDTH,
  HYPERBOLA_HEIGHT,
  HYPERBOLA_X,
  PARABOLA_AXIS_LEN,
  PARABOLA_BASE_HALF,
  PARABOLA_BASE_WIDTH,
  PARABOLA_BOT_X,
  PARABOLA_TOP_X,
  PARABOLA_TOP_Y,
  PieceId,
  SLANT_HEIGHT,
  slantFromApex,
  slantFromBase,
} from './conicMath';

export type DimensionDetailLevel = 'basic' | 'complex';

export interface DimensionItem {
  group: THREE.Group;
  categories: Exclude<DimensionCategory, 'all' | 'off'>[];
  pieces: PieceId[];
  /** When true, only shown when that specific piece is selected/focused (keeps full-model view uncluttered). */
  focusedOnly?: boolean;
  /** 'complex' items can be hidden cleanly while keeping 'basic' measurements visible. */
  complexity: DimensionDetailLevel;
}

export interface DimensionSystem {
  root: THREE.Group;
  items: DimensionItem[];
  updateVisibility: (
    category: DimensionCategory,
    focusedPiece: PieceId | 'all',
    dimensionsVisible: boolean,
    detailLevel: DimensionDetailLevel
  ) => void;
  getVisibleCount: (
    category: DimensionCategory,
    focusedPiece: PieceId | 'all',
    dimensionsVisible: boolean,
    detailLevel: DimensionDetailLevel
  ) => number;
  dispose: () => void;
}

const CAT_COLORS = {
  overall: '#4a3424',
  horizontal: '#4f7942',
  vertical: '#6f4e37',
  inclined: '#3d6033',
  radial: '#6f4e37',
  angles: '#4f7942',
  thickness: '#707572',
  slot: '#563b29',
} as const;

export function buildDimensionSystem(thicknessMm: number, kerfMm: number): DimensionSystem {
  const root = new THREE.Group();
  root.name = 'dimensions_root';
  const items: DimensionItem[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const registerMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  function makeLabelSprite(text: string, subText: string | undefined, accentHex: string, scaleFactor = 1): THREE.Sprite {
    const padX = 14;
    const fontMain = '600 26px "IBM Plex Mono", monospace';
    const fontSub = '500 16px "DM Sans", sans-serif';

    const measure = document.createElement('canvas').getContext('2d')!;
    measure.font = fontMain;
    const mainW = measure.measureText(text).width;
    let subW = 0;
    if (subText) {
      measure.font = fontSub;
      subW = measure.measureText(subText).width;
    }

    const w = Math.ceil(Math.max(mainW, subW) + padX * 2 + 12);
    const h = subText ? 60 : 40;

    const canvas = document.createElement('canvas');
    canvas.width = w * 2;
    canvas.height = h * 2;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(2, 2);

    ctx.fillStyle = 'rgba(241, 243, 241, 0.96)';
    ctx.strokeStyle = 'rgba(111, 78, 55, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(1, 1, w - 2, h - 2, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accentHex;
    ctx.fillRect(1, 1, 5, h - 2);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    if (subText) {
      ctx.font = fontSub;
      ctx.fillStyle = '#6f4e37';
      ctx.fillText(subText, padX + 4, 17);
      ctx.font = fontMain;
      ctx.fillStyle = '#4a3424';
      ctx.fillText(text, padX + 4, 41);
    } else {
      ctx.font = fontMain;
      ctx.fillStyle = '#4a3424';
      ctx.fillText(text, padX + 4, h / 2 + 1);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    textures.push(tex);

    const mat = registerMat(
      new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        sizeAttenuation: true,
      })
    );
    const sprite = new THREE.Sprite(mat);
    const worldH = (h / 11) * scaleFactor;
    const worldW = (w / h) * worldH;
    sprite.scale.set(worldW, worldH, 1);
    sprite.renderOrder = 30;
    return sprite;
  }

  function makeLine(points: THREE.Vector3[], colorHex: string, dashed = false, opacity = 0.9): THREE.Line {
    const geo = registerGeo(new THREE.BufferGeometry().setFromPoints(points));
    const mat = registerMat(
      dashed
        ? new THREE.LineDashedMaterial({
            color: colorHex,
            dashSize: 2.0,
            gapSize: 1.3,
            transparent: true,
            opacity,
            depthTest: false,
          })
        : new THREE.LineBasicMaterial({
            color: colorHex,
            transparent: true,
            opacity,
            depthTest: false,
          })
    );
    const line = new THREE.Line(geo, mat);
    if (dashed) line.computeLineDistances();
    line.renderOrder = 20;
    return line;
  }

  function makePointDot(pos: THREE.Vector3, colorHex: string, radius = 1.15): THREE.Mesh {
    const geo = registerGeo(new THREE.SphereGeometry(radius, 12, 10));
    const mat = registerMat(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 25;
    return mesh;
  }

  function makeArrowCone(pos: THREE.Vector3, dir: THREE.Vector3, colorHex: string, size = 1.9): THREE.Mesh {
    const geo = registerGeo(new THREE.ConeGeometry(size * 0.4, size, 12));
    const mat = registerMat(
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      })
    );
    const cone = new THREE.Mesh(geo, mat);
    cone.position.copy(pos);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    cone.renderOrder = 22;
    return cone;
  }

  function addLinearDim(opts: {
    a: THREE.Vector3;
    b: THREE.Vector3;
    extA?: THREE.Vector3;
    extB?: THREE.Vector3;
    text: string;
    subText?: string;
    color: string;
    categories: Exclude<DimensionCategory, 'all' | 'off'>[];
    pieces: PieceId[];
    labelOffset?: THREE.Vector3;
    labelScale?: number;
    doubleArrow?: boolean;
    focusedOnly?: boolean;
    showDots?: boolean;
    labelT?: number;
    complexity?: DimensionDetailLevel;
  }) {
    const g = new THREE.Group();
    const {
      a,
      b,
      extA,
      extB,
      text,
      subText,
      color,
      labelOffset,
      labelScale = 0.95,
      doubleArrow = true,
      showDots = false,
      labelT = 0.5,
    } = opts;

    if (extA) g.add(makeLine([extA, a], color, true, 0.5));
    if (extB) g.add(makeLine([extB, b], color, true, 0.5));

    g.add(makeLine([a, b], color, false, 0.94));

    if (showDots) {
      g.add(makePointDot(extA ?? a, color, 1.05));
      g.add(makePointDot(extB ?? b, color, 1.05));
    }

    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len > 0.5) {
      dir.normalize();
      if (doubleArrow) {
        g.add(makeArrowCone(a.clone().addScaledVector(dir, 0.95), dir.clone().negate(), color, 1.8));
        g.add(makeArrowCone(b.clone().addScaledVector(dir, -0.95), dir, color, 1.8));
      } else {
        g.add(makeArrowCone(b.clone().addScaledVector(dir, -0.95), dir, color, 1.8));
      }
    }

    const mid = a.clone().lerp(b, labelT);
    if (labelOffset) mid.add(labelOffset);
    const sprite = makeLabelSprite(text, subText, color, labelScale);
    sprite.position.copy(mid);
    g.add(sprite);

    root.add(g);
    items.push({
      group: g,
      categories: opts.categories,
      pieces: opts.pieces,
      focusedOnly: opts.focusedOnly,
      complexity: opts.complexity ?? (opts.focusedOnly ? 'complex' : 'basic'),
    });
  }

  function addPointCallout(opts: {
    pt: THREE.Vector3;
    labelPos: THREE.Vector3;
    text: string;
    subText?: string;
    color: string;
    categories: Exclude<DimensionCategory, 'all' | 'off'>[];
    pieces: PieceId[];
    labelScale?: number;
    focusedOnly?: boolean;
    complexity?: DimensionDetailLevel;
  }) {
    const g = new THREE.Group();
    g.add(makePointDot(opts.pt, opts.color, 1.3));
    g.add(makeLine([opts.pt, opts.labelPos], opts.color, true, 0.72));
    const sprite = makeLabelSprite(opts.text, opts.subText, opts.color, opts.labelScale ?? 0.8);
    sprite.position.copy(opts.labelPos);
    g.add(sprite);
    root.add(g);
    items.push({
      group: g,
      categories: opts.categories,
      pieces: opts.pieces,
      focusedOnly: opts.focusedOnly,
      complexity: opts.complexity ?? 'complex',
    });
  }

  function addAngleArc(opts: {
    center: THREE.Vector3;
    radius: number;
    uAxis: THREE.Vector3;
    vAxis: THREE.Vector3;
    startAngle: number;
    endAngle: number;
    text: string;
    subText?: string;
    color: string;
    categories: Exclude<DimensionCategory, 'all' | 'off'>[];
    pieces: PieceId[];
    labelRadiusOffset?: number;
    labelScale?: number;
    focusedOnly?: boolean;
    complexity?: DimensionDetailLevel;
  }) {
    const g = new THREE.Group();
    const segs = 28;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = opts.startAngle + ((opts.endAngle - opts.startAngle) * i) / segs;
      pts.push(
        opts.center
          .clone()
          .addScaledVector(opts.uAxis, Math.cos(a) * opts.radius)
          .addScaledVector(opts.vAxis, Math.sin(a) * opts.radius)
      );
    }
    g.add(makeLine(pts, opts.color, false, 0.92));

    const midA = (opts.startAngle + opts.endAngle) / 2;
    const labelR = opts.radius + (opts.labelRadiusOffset ?? 6);
    const lp = opts.center
      .clone()
      .addScaledVector(opts.uAxis, Math.cos(midA) * labelR)
      .addScaledVector(opts.vAxis, Math.sin(midA) * labelR);
    const sprite = makeLabelSprite(opts.text, opts.subText, opts.color, opts.labelScale ?? 0.84);
    sprite.position.copy(lp);
    g.add(sprite);

    root.add(g);
    items.push({
      group: g,
      categories: opts.categories,
      pieces: opts.pieces,
      focusedOnly: opts.focusedOnly,
      complexity: opts.complexity ?? (opts.focusedOnly ? 'complex' : 'basic'),
    });
  }

  const slotWidthMm = thicknessMm + kerfMm;
  const tCm = thicknessMm / 10;
  const rightNormal = new THREE.Vector3(100, 50, 0).normalize();
  const leftNormal = new THREE.Vector3(-100, 50, 0).normalize();

  // =========================================================================
  // 1. OVERALL CONE DIMENSIONS (shown on All & relevant focused views)
  // =========================================================================
  addLinearDim({
    a: new THREE.Vector3(-CONE_RADIUS, 0.3, 64),
    b: new THREE.Vector3(CONE_RADIUS, 0.3, 64),
    extA: new THREE.Vector3(-CONE_RADIUS, 0.3, 0),
    extB: new THREE.Vector3(CONE_RADIUS, 0.3, 0),
    text: 'Ø 100.0 cm',
    subText: 'Base Diameter (X)',
    color: CAT_COLORS.overall,
    categories: ['overall', 'horizontal', 'radial'],
    pieces: ['base', 'triangle'],
    labelOffset: new THREE.Vector3(0, 3.0, 0),
    labelScale: 1.04,
  });

  addLinearDim({
    a: new THREE.Vector3(-64, 0.3, -CONE_RADIUS),
    b: new THREE.Vector3(-64, 0.3, CONE_RADIUS),
    extA: new THREE.Vector3(0, 0.3, -CONE_RADIUS),
    extB: new THREE.Vector3(0, 0.3, CONE_RADIUS),
    text: 'Ø 100.0 cm',
    subText: 'Cross Diameter (Z)',
    color: CAT_COLORS.overall,
    categories: ['overall', 'horizontal', 'radial'],
    pieces: ['base'],
    labelOffset: new THREE.Vector3(0, 3.0, 0),
    labelScale: 0.94,
  });

  addLinearDim({
    a: new THREE.Vector3(0, 0.6, 40),
    b: new THREE.Vector3(CONE_RADIUS, 0.6, 40),
    extA: new THREE.Vector3(0, 0.6, 0),
    extB: new THREE.Vector3(CONE_RADIUS, 0.6, 0),
    text: 'R = 50.0 cm',
    subText: 'Base Radius (+X)',
    color: CAT_COLORS.radial,
    categories: ['overall', 'radial', 'horizontal'],
    pieces: ['base'],
    labelOffset: new THREE.Vector3(0, 3.0, 0),
    labelScale: 0.9,
  });

  addLinearDim({
    a: new THREE.Vector3(-62, 0, 0),
    b: new THREE.Vector3(-62, CONE_HEIGHT, 0),
    extA: new THREE.Vector3(-CONE_RADIUS, 0, 0),
    extB: new THREE.Vector3(0, CONE_HEIGHT, 0),
    text: '100.0 cm',
    subText: 'Cone Height (H)',
    color: CAT_COLORS.vertical,
    categories: ['overall', 'vertical'],
    pieces: ['triangle'],
    labelOffset: new THREE.Vector3(-12, 0, 0),
    labelScale: 1.04,
  });

  addLinearDim({
    a: new THREE.Vector3(-CONE_RADIUS, 0, 0).addScaledVector(leftNormal, 11),
    b: new THREE.Vector3(0, CONE_HEIGHT, 0).addScaledVector(leftNormal, 11),
    extA: new THREE.Vector3(-CONE_RADIUS, 0, 0),
    extB: new THREE.Vector3(0, CONE_HEIGHT, 0),
    text: `${SLANT_HEIGHT.toFixed(1)} cm`,
    subText: 'Left Slant Edge',
    color: CAT_COLORS.inclined,
    categories: ['overall', 'inclined'],
    pieces: ['triangle'],
    labelOffset: leftNormal.clone().multiplyScalar(8),
    labelScale: 0.98,
  });

  addLinearDim({
    a: new THREE.Vector3(CONE_RADIUS, 0, 0).addScaledVector(rightNormal, 28),
    b: new THREE.Vector3(0, CONE_HEIGHT, 0).addScaledVector(rightNormal, 28),
    extA: new THREE.Vector3(CONE_RADIUS, 0, 0),
    extB: new THREE.Vector3(0, CONE_HEIGHT, 0),
    text: `${SLANT_HEIGHT.toFixed(1)} cm`,
    subText: 'Right Slant Edge',
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['triangle'],
    labelOffset: rightNormal.clone().multiplyScalar(8),
    labelScale: 0.92,
  });

  addLinearDim({
    a: new THREE.Vector3(-22, -tCm, 54),
    b: new THREE.Vector3(-22, 0, 54),
    extA: new THREE.Vector3(-22, -tCm, 45),
    extB: new THREE.Vector3(-22, 0, 45),
    text: `t = ${thicknessMm.toFixed(1)} mm`,
    subText: `Slot W: ${slotWidthMm.toFixed(1)} mm`,
    color: CAT_COLORS.thickness,
    categories: ['overall', 'vertical', 'angles'],
    pieces: ['base', 'triangle'],
    labelOffset: new THREE.Vector3(-12, -4, 4),
    labelScale: 0.86,
  });

  addAngleArc({
    center: new THREE.Vector3(-CONE_RADIUS, 0, 0),
    radius: 17,
    uAxis: new THREE.Vector3(1, 0, 0),
    vAxis: new THREE.Vector3(0, 1, 0),
    startAngle: 0,
    endAngle: BASE_ANGLE_RAD,
    text: `${BASE_ANGLE_DEG.toFixed(1)}°`,
    subText: 'Base Angle',
    color: CAT_COLORS.angles,
    categories: ['overall', 'angles'],
    pieces: ['triangle'],
    labelRadiusOffset: 6.5,
  });

  // =========================================================================
  // 2. BASE DISC — EXTRA FOCUSED MULTI-POINT DIMENSIONS
  // =========================================================================
  // Radius left (-X), front (+Z), back (-Z)
  addLinearDim({
    a: new THREE.Vector3(-CONE_RADIUS, 0.8, 0),
    b: new THREE.Vector3(0, 0.8, 0),
    text: 'R = 50.0 cm',
    subText: 'Center → Left Rim',
    color: CAT_COLORS.radial,
    categories: ['radial', 'horizontal'],
    pieces: ['base'],
    labelOffset: new THREE.Vector3(0, 3.2, -10),
    labelScale: 0.8,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(0, 0.8, 0),
    b: new THREE.Vector3(0, 0.8, CONE_RADIUS),
    text: 'R = 50.0 cm',
    subText: 'Center → Front Rim',
    color: CAT_COLORS.radial,
    categories: ['radial', 'horizontal'],
    pieces: ['base'],
    labelOffset: new THREE.Vector3(-12, 3.2, 0),
    labelScale: 0.8,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(0, 0.8, -CONE_RADIUS),
    b: new THREE.Vector3(0, 0.8, 0),
    text: 'R = 50.0 cm',
    subText: 'Back Rim → Center',
    color: CAT_COLORS.radial,
    categories: ['radial', 'horizontal'],
    pieces: ['base'],
    labelOffset: new THREE.Vector3(-12, 3.2, 0),
    labelScale: 0.8,
    focusedOnly: true,
    showDots: true,
  });
  // Left rim -> Hyperbola line (85.0 cm)
  addLinearDim({
    a: new THREE.Vector3(-CONE_RADIUS, 1.0, -40),
    b: new THREE.Vector3(HYPERBOLA_X, 1.0, -40),
    extA: new THREE.Vector3(-CONE_RADIUS, 1.0, 0),
    extB: new THREE.Vector3(HYPERBOLA_X, 1.0, -HYPERBOLA_BASE_HALF),
    text: '85.0 cm',
    subText: 'Left Rim → Hyperbola',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['base'],
    labelOffset: new THREE.Vector3(0, 3.2, -2),
    labelScale: 0.82,
    focusedOnly: true,
  });
  // Hyperbola line -> Right rim (15.0 cm)
  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X, 1.0, -40),
    b: new THREE.Vector3(CONE_RADIUS, 1.0, -40),
    extA: new THREE.Vector3(HYPERBOLA_X, 1.0, -HYPERBOLA_BASE_HALF),
    extB: new THREE.Vector3(CONE_RADIUS, 1.0, 0),
    text: '15.0 cm',
    subText: 'Hyperbola → Rim',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['base'],
    labelOffset: new THREE.Vector3(6, 6.2, -2),
    labelScale: 0.8,
    focusedOnly: true,
  });
  // Back diameter along X
  addLinearDim({
    a: new THREE.Vector3(-CONE_RADIUS, 0.3, -64),
    b: new THREE.Vector3(CONE_RADIUS, 0.3, -64),
    extA: new THREE.Vector3(-CONE_RADIUS, 0.3, 0),
    extB: new THREE.Vector3(CONE_RADIUS, 0.3, 0),
    text: 'Ø 100.0 cm',
    subText: 'Back Diameter Check',
    color: CAT_COLORS.overall,
    categories: ['overall', 'horizontal', 'radial'],
    pieces: ['base'],
    labelOffset: new THREE.Vector3(0, 3.0, 0),
    labelScale: 0.86,
    focusedOnly: true,
  });
  // Hyperbola chord length on base disc
  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X, 1.0, -HYPERBOLA_BASE_HALF),
    b: new THREE.Vector3(HYPERBOLA_X, 1.0, HYPERBOLA_BASE_HALF),
    text: `${HYPERBOLA_BASE_WIDTH.toFixed(1)} cm`,
    subText: 'Hyperbola Chord (±35.7)',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['base'],
    labelOffset: new THREE.Vector3(14, 3.2, 0),
    labelScale: 0.8,
    focusedOnly: true,
    showDots: true,
  });
  // Circumference callout
  addPointCallout({
    pt: new THREE.Vector3(CONE_RADIUS * Math.cos(Math.PI * 0.25), 0.3, CONE_RADIUS * Math.sin(Math.PI * 0.25)),
    labelPos: new THREE.Vector3(56, 8, 52),
    text: 'C = 314.2 cm',
    subText: 'Circumference (2πR)',
    color: CAT_COLORS.radial,
    categories: ['radial'],
    pieces: ['base'],
    focusedOnly: true,
  });
  addPointCallout({
    pt: new THREE.Vector3(0, 0.3, 0),
    labelPos: new THREE.Vector3(-22, 16, 22),
    text: '(0, 0) Center',
    subText: 'Parabola x = 0 · Area 7854 cm²',
    color: CAT_COLORS.overall,
    categories: ['horizontal', 'radial'],
    pieces: ['base'],
    focusedOnly: true,
  });

  // =========================================================================
  // 3. CENTRAL TRIANGLE — ALL SLOTS, GAPS, COORDINATES & ANGLES
  // =========================================================================
  addAngleArc({
    center: new THREE.Vector3(0, CONE_HEIGHT, 0),
    radius: 20,
    uAxis: new THREE.Vector3(0, -1, 0),
    vAxis: new THREE.Vector3(-1, 0, 0),
    startAngle: -HALF_APEX_RAD,
    endAngle: HALF_APEX_RAD,
    text: `${(HALF_APEX_DEG * 2).toFixed(1)}°`,
    subText: `Apex (±${HALF_APEX_DEG.toFixed(1)}°)`,
    color: CAT_COLORS.angles,
    categories: ['angles'],
    pieces: ['triangle'],
    labelRadiusOffset: 7,
  });

  // Right base angle 63.4° (focused)
  addAngleArc({
    center: new THREE.Vector3(CONE_RADIUS, 0, 0),
    radius: 17,
    uAxis: new THREE.Vector3(-1, 0, 0),
    vAxis: new THREE.Vector3(0, 1, 0),
    startAngle: 0,
    endAngle: BASE_ANGLE_RAD,
    text: `${BASE_ANGLE_DEG.toFixed(1)}°`,
    subText: 'Right Base ∠',
    color: CAT_COLORS.angles,
    categories: ['angles'],
    pieces: ['triangle'],
    labelRadiusOffset: 6.5,
    focusedOnly: true,
  });

  // Left & Right half-bases (50 cm each)
  addLinearDim({
    a: new THREE.Vector3(-CONE_RADIUS, 3, 14),
    b: new THREE.Vector3(0, 3, 14),
    extA: new THREE.Vector3(-CONE_RADIUS, 0, 0),
    extB: new THREE.Vector3(0, 0, 0),
    text: '50.0 cm',
    subText: 'Left Half-Base',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['triangle'],
    labelOffset: new THREE.Vector3(0, -2, 4),
    labelScale: 0.8,
    focusedOnly: true,
  });
  addLinearDim({
    a: new THREE.Vector3(0, 3, 14),
    b: new THREE.Vector3(CONE_RADIUS, 3, 14),
    extA: new THREE.Vector3(0, 0, 0),
    extB: new THREE.Vector3(CONE_RADIUS, 0, 0),
    text: '50.0 cm',
    subText: 'Right Half-Base',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['triangle'],
    labelOffset: new THREE.Vector3(0, -2, 4),
    labelScale: 0.8,
    focusedOnly: true,
  });

  // Vertical center height axis (focused)
  addLinearDim({
    a: new THREE.Vector3(0, 0, -10),
    b: new THREE.Vector3(0, CONE_HEIGHT, -10),
    text: '100.0 cm',
    subText: 'Center Vertical Axis',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['triangle'],
    labelOffset: new THREE.Vector3(-12, 8, -4),
    labelScale: 0.8,
    focusedOnly: true,
  });

  // Right-slant-edge slot mouth coordinates & gaps
  const slotDefs: Array<{
    name: string;
    mouth: [number, number];
    inner: [number, number];
    len: number;
    angleDeg: number;
    piece: PieceId;
  }> = [
    { name: 'Circle', mouth: [CIRCLE_RADIUS, CIRCLE_Y], inner: [0, CIRCLE_Y], len: CIRCLE_RADIUS, angleDeg: 0, piece: 'circle' },
    {
      name: 'Ellipse',
      mouth: [ELLIPSE_X_RIGHT, ELLIPSE_Y_RIGHT],
      inner: [ELLIPSE_CENTER_X, ELLIPSE_CENTER_Y],
      len: ELLIPSE_SEMI_MAJOR,
      angleDeg: ELLIPSE_ANGLE_DEG,
      piece: 'ellipse',
    },
    {
      name: 'Parabola',
      mouth: [PARABOLA_TOP_X, PARABOLA_TOP_Y],
      inner: [(PARABOLA_TOP_X + PARABOLA_BOT_X) / 2, PARABOLA_TOP_Y / 2],
      len: PARABOLA_AXIS_LEN / 2,
      angleDeg: BASE_ANGLE_DEG,
      piece: 'parabola',
    },
    {
      name: 'Hyperbola',
      mouth: [HYPERBOLA_X, HYPERBOLA_HEIGHT],
      inner: [HYPERBOLA_X, HYPERBOLA_HEIGHT / 2],
      len: HYPERBOLA_HEIGHT / 2,
      angleDeg: 90,
      piece: 'hyperbola',
    },
  ];

  slotDefs.forEach((sd, i) => {
    const mPt = new THREE.Vector3(sd.mouth[0], sd.mouth[1], 0);
    const inPt = new THREE.Vector3(sd.inner[0], sd.inner[1], 0);
    const out = rightNormal.clone().multiplyScalar(11 + (i % 2) * 3);

    // Cumulative slant from apex (shown in Angles & Slots)
    addLinearDim({
      a: mPt,
      b: mPt.clone().add(out),
      text: `${slantFromApex(sd.mouth[1]).toFixed(1)} cm`,
      subText: `${sd.name} from Apex`,
      color: CAT_COLORS.angles,
      categories: ['angles', 'inclined'],
      pieces: ['triangle', sd.piece],
      labelOffset: rightNormal.clone().multiplyScalar(7),
      labelScale: 0.78,
      doubleArrow: false,
    });

    // Detailed focused slot dimensions: exact slot depth + blind end coordinate + mouth horizontal & vertical!
    addLinearDim({
      a: mPt.clone().add(new THREE.Vector3(0, 0, 7)),
      b: inPt.clone().add(new THREE.Vector3(0, 0, 7)),
      extA: mPt,
      extB: inPt,
      text: `Slot ${sd.len.toFixed(1)} cm`,
      subText: `${sd.name} · W ${slotWidthMm.toFixed(1)} mm`,
      color: CAT_COLORS.slot,
      categories: ['angles', 'inclined'],
      pieces: ['triangle'],
      labelOffset: new THREE.Vector3(-4, 2, 5),
      labelScale: 0.76,
      focusedOnly: true,
      showDots: true,
    });

    // Mouth height from base (vertical)
    addLinearDim({
      a: new THREE.Vector3(56 + i * 10, 0, 0),
      b: new THREE.Vector3(56 + i * 10, sd.mouth[1], 0),
      extA: new THREE.Vector3(CONE_RADIUS, 0, 0),
      extB: mPt,
      text: `${sd.mouth[1].toFixed(1)} cm`,
      subText: `${sd.name} Y`,
      color: CAT_COLORS.vertical,
      categories: ['vertical'],
      pieces: ['triangle'],
      labelOffset: new THREE.Vector3(2, 0, 0),
      labelScale: 0.72,
      focusedOnly: true,
      labelT: 0.85,
    });

    // Blind slot end point coordinate callout
    addPointCallout({
      pt: inPt,
      labelPos: new THREE.Vector3(sd.inner[0] - 18, sd.inner[1] + (i === 1 ? -6 : 4), -14),
      text: `(${sd.inner[0].toFixed(1)}, ${sd.inner[1].toFixed(1)})`,
      subText: `${sd.name} Slot End`,
      color: CAT_COLORS.slot,
      categories: ['horizontal', 'vertical', 'angles'],
      pieces: ['triangle'],
      labelScale: 0.72,
      focusedOnly: true,
    });
  });

  // Edge-to-edge slant gap dimensions along Triangle right edge (focusedOnly)
  const rightEdgeChain: Array<[string, [number, number]]> = [
    ['Apex', [0, CONE_HEIGHT]],
    ['C', [CIRCLE_RADIUS, CIRCLE_Y]],
    ['E', [ELLIPSE_X_RIGHT, ELLIPSE_Y_RIGHT]],
    ['P', [PARABOLA_TOP_X, PARABOLA_TOP_Y]],
    ['H', [HYPERBOLA_X, HYPERBOLA_HEIGHT]],
    ['Base', [CONE_RADIUS, 0]],
  ];
  for (let i = 0; i < rightEdgeChain.length - 1; i++) {
    const [n1, p1] = rightEdgeChain[i];
    const [n2, p2] = rightEdgeChain[i + 1];
    const gap = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    addLinearDim({
      a: new THREE.Vector3(p1[0], p1[1], 0).addScaledVector(rightNormal, 4),
      b: new THREE.Vector3(p2[0], p2[1], 0).addScaledVector(rightNormal, 4),
      text: `${gap.toFixed(1)} cm`,
      subText: `${n1} → ${n2} gap`,
      color: CAT_COLORS.inclined,
      categories: ['inclined'],
      pieces: ['triangle'],
      labelOffset: rightNormal.clone().multiplyScalar(5.5),
      labelScale: 0.72,
      focusedOnly: true,
    });
  }

  // Left slant check point for Ellipse low end (-41, 18)
  addLinearDim({
    a: new THREE.Vector3(-CONE_RADIUS, 0, 0).addScaledVector(leftNormal, 4),
    b: new THREE.Vector3(ELLIPSE_X_LEFT, ELLIPSE_Y_LEFT, 0).addScaledVector(leftNormal, 4),
    text: `${slantFromBase(ELLIPSE_Y_LEFT).toFixed(1)} cm`,
    subText: 'Left Base → Ellipse',
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['triangle', 'ellipse'],
    labelOffset: leftNormal.clone().multiplyScalar(8),
    labelScale: 0.76,
    focusedOnly: true,
  });

  // =========================================================================
  // 4. CIRCLE — MULTI-POINT FOCUSED DIMENSIONS
  // =========================================================================
  addLinearDim({
    a: new THREE.Vector3(-CIRCLE_RADIUS, CIRCLE_Y + 4, 0),
    b: new THREE.Vector3(CIRCLE_RADIUS, CIRCLE_Y + 4, 0),
    extA: new THREE.Vector3(-CIRCLE_RADIUS, CIRCLE_Y, 0),
    extB: new THREE.Vector3(CIRCLE_RADIUS, CIRCLE_Y, 0),
    text: `Ø ${(CIRCLE_RADIUS * 2).toFixed(1)} cm`,
    subText: `R = ${CIRCLE_RADIUS.toFixed(1)} cm (X)`,
    color: CAT_COLORS.radial,
    categories: ['radial', 'horizontal'],
    pieces: ['circle'],
    labelOffset: new THREE.Vector3(0, 5.2, 12),
    labelScale: 0.9,
  });

  addLinearDim({
    a: new THREE.Vector3(CIRCLE_RADIUS + 4, 0, -14),
    b: new THREE.Vector3(CIRCLE_RADIUS + 4, CIRCLE_Y, -14),
    extA: new THREE.Vector3(0, 0, -14),
    extB: new THREE.Vector3(0, CIRCLE_Y, -14),
    text: `${CIRCLE_Y.toFixed(1)} cm`,
    subText: 'Height from Base',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['circle'],
    labelOffset: new THREE.Vector3(6, 12, -2),
    labelScale: 0.85,
  });

  // Focused extra Circle dimensions
  addLinearDim({
    a: new THREE.Vector3(-22, CIRCLE_Y, -CIRCLE_RADIUS),
    b: new THREE.Vector3(-22, CIRCLE_Y, CIRCLE_RADIUS),
    extA: new THREE.Vector3(0, CIRCLE_Y, -CIRCLE_RADIUS),
    extB: new THREE.Vector3(0, CIRCLE_Y, CIRCLE_RADIUS),
    text: `Ø ${(CIRCLE_RADIUS * 2).toFixed(1)} cm`,
    subText: 'Cross Diameter (Z)',
    color: CAT_COLORS.radial,
    categories: ['radial', 'horizontal'],
    pieces: ['circle'],
    labelOffset: new THREE.Vector3(-8, 4, 0),
    labelScale: 0.82,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(0, CIRCLE_Y + 1, 0),
    b: new THREE.Vector3(0, CIRCLE_Y + 1, CIRCLE_RADIUS),
    text: 'R = 14.0 cm',
    subText: 'Center → Front Rim',
    color: CAT_COLORS.radial,
    categories: ['radial', 'horizontal'],
    pieces: ['circle'],
    labelOffset: new THREE.Vector3(8, 3, 2),
    labelScale: 0.78,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(-CIRCLE_RADIUS, CIRCLE_Y + 1, 5),
    b: new THREE.Vector3(0, CIRCLE_Y + 1, 5),
    extA: new THREE.Vector3(-CIRCLE_RADIUS, CIRCLE_Y, 0),
    extB: new THREE.Vector3(0, CIRCLE_Y, 0),
    text: 'Slot 14.0 cm',
    subText: `W = ${slotWidthMm.toFixed(1)} mm`,
    color: CAT_COLORS.slot,
    categories: ['angles', 'horizontal'],
    pieces: ['circle'],
    labelOffset: new THREE.Vector3(-6, -4, 6),
    labelScale: 0.8,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(-22, CIRCLE_Y, 0),
    b: new THREE.Vector3(-22, CONE_HEIGHT, 0),
    extA: new THREE.Vector3(0, CIRCLE_Y, 0),
    extB: new THREE.Vector3(0, CONE_HEIGHT, 0),
    text: `${(CONE_HEIGHT - CIRCLE_Y).toFixed(1)} cm`,
    subText: 'Vertical to Apex',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['circle'],
    labelOffset: new THREE.Vector3(-12, 0, 0),
    labelScale: 0.82,
    focusedOnly: true,
  });
  addLinearDim({
    a: new THREE.Vector3(CIRCLE_RADIUS, CIRCLE_Y, 0).addScaledVector(rightNormal, 4),
    b: new THREE.Vector3(0, CONE_HEIGHT, 0).addScaledVector(rightNormal, 4),
    text: `${slantFromApex(CIRCLE_Y).toFixed(1)} cm`,
    subText: 'Slant to Apex',
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['circle'],
    labelOffset: rightNormal.clone().multiplyScalar(8),
    labelScale: 0.8,
    focusedOnly: true,
  });
  addLinearDim({
    a: new THREE.Vector3(CONE_RADIUS, 0, 0).addScaledVector(rightNormal, 4),
    b: new THREE.Vector3(CIRCLE_RADIUS, CIRCLE_Y, 0).addScaledVector(rightNormal, 4),
    text: `${slantFromBase(CIRCLE_Y).toFixed(1)} cm`,
    subText: 'Slant from Base',
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['circle'],
    labelOffset: rightNormal.clone().multiplyScalar(9),
    labelScale: 0.78,
    focusedOnly: true,
  });
  // Vertical gap from Circle right rim straight down to Ellipse top-right curve at x = 14
  const eYat14 = ELLIPSE_Y_LEFT + (ELLIPSE_DY / ELLIPSE_DX) * (14 - ELLIPSE_X_LEFT);
  addLinearDim({
    a: new THREE.Vector3(14, eYat14, 0),
    b: new THREE.Vector3(14, CIRCLE_Y, 0),
    text: `${(CIRCLE_Y - eYat14).toFixed(1)} cm`,
    subText: 'Gap to Ellipse',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['circle'],
    labelOffset: new THREE.Vector3(11, 0, 10),
    labelScale: 0.78,
    focusedOnly: true,
    showDots: true,
  });
  addPointCallout({
    pt: new THREE.Vector3(0, CIRCLE_Y, -CIRCLE_RADIUS),
    labelPos: new THREE.Vector3(0, CIRCLE_Y + 14, -28),
    text: 'C = 88.0 cm',
    subText: 'Circumference · 0° flat',
    color: CAT_COLORS.radial,
    categories: ['radial', 'angles'],
    pieces: ['circle'],
    focusedOnly: true,
  });

  // =========================================================================
  // 5. ELLIPSE — MULTI-POINT FOCUSED DIMENSIONS
  // =========================================================================
  const eA = new THREE.Vector3(ELLIPSE_X_LEFT, ELLIPSE_Y_LEFT, 0);
  const eB = new THREE.Vector3(ELLIPSE_X_RIGHT, ELLIPSE_Y_RIGHT, 0);
  const eC = new THREE.Vector3(ELLIPSE_CENTER_X, ELLIPSE_CENTER_Y, 0);
  const ePerpUp = new THREE.Vector3(-Math.sin(ELLIPSE_ANGLE_RAD), Math.cos(ELLIPSE_ANGLE_RAD), 0);

  addLinearDim({
    a: eA.clone().addScaledVector(ePerpUp, 5),
    b: eB.clone().addScaledVector(ePerpUp, 5),
    extA: eA,
    extB: eB,
    text: `2a = ${ELLIPSE_MAJOR.toFixed(1)} cm`,
    subText: `a = ${ELLIPSE_SEMI_MAJOR.toFixed(1)} cm (Major)`,
    color: CAT_COLORS.inclined,
    categories: ['inclined', 'radial'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(-2, 5, 16),
    labelScale: 0.88,
  });

  addLinearDim({
    a: new THREE.Vector3(ELLIPSE_CENTER_X, ELLIPSE_CENTER_Y, -ELLIPSE_SEMI_MINOR),
    b: new THREE.Vector3(ELLIPSE_CENTER_X, ELLIPSE_CENTER_Y, ELLIPSE_SEMI_MINOR),
    text: `2b = ${ELLIPSE_MINOR.toFixed(1)} cm`,
    subText: `b = ${ELLIPSE_SEMI_MINOR.toFixed(1)} cm (Minor)`,
    color: CAT_COLORS.horizontal,
    categories: ['horizontal', 'radial'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(-6, 5, 6),
    labelScale: 0.86,
  });

  addLinearDim({
    a: new THREE.Vector3(ELLIPSE_X_LEFT - 6, 0, 0),
    b: new THREE.Vector3(ELLIPSE_X_LEFT - 6, ELLIPSE_Y_LEFT, 0),
    extA: new THREE.Vector3(ELLIPSE_X_LEFT, 0, 0),
    extB: eA,
    text: `${ELLIPSE_Y_LEFT.toFixed(1)} cm`,
    subText: 'Left Tip Height',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['ellipse', 'triangle'],
    labelOffset: new THREE.Vector3(-12, 0, 0),
    labelScale: 0.82,
  });

  addLinearDim({
    a: new THREE.Vector3(56, 0, 0),
    b: new THREE.Vector3(56, ELLIPSE_Y_RIGHT, 0),
    extA: new THREE.Vector3(CONE_RADIUS, 0, 0),
    extB: eB,
    text: `${ELLIPSE_Y_RIGHT.toFixed(1)} cm`,
    subText: 'Right Tip Height',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['ellipse', 'triangle'],
    labelOffset: new THREE.Vector3(12, 10, 0),
    labelScale: 0.82,
  });

  addLinearDim({
    a: new THREE.Vector3(ELLIPSE_X_LEFT, 10, 12),
    b: new THREE.Vector3(ELLIPSE_X_RIGHT, 10, 12),
    extA: eA,
    extB: new THREE.Vector3(ELLIPSE_X_RIGHT, 10, 0),
    text: `Δx = ${ELLIPSE_DX.toFixed(1)} cm`,
    subText: `Rise Δy = ${ELLIPSE_DY.toFixed(1)} cm`,
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(0, -4, 4),
    labelScale: 0.82,
  });

  addAngleArc({
    center: eA,
    radius: 16,
    uAxis: new THREE.Vector3(1, 0, 0),
    vAxis: new THREE.Vector3(0, 1, 0),
    startAngle: 0,
    endAngle: ELLIPSE_ANGLE_RAD,
    text: `${ELLIPSE_ANGLE_DEG.toFixed(1)}°`,
    subText: 'Tilt from Base',
    color: CAT_COLORS.angles,
    categories: ['angles'],
    pieces: ['ellipse'],
    labelRadiusOffset: 7,
  });

  // Focused extra Ellipse point-to-point dimensions
  addLinearDim({
    a: eA.clone().add(new THREE.Vector3(0, 0, 4)),
    b: eC.clone().add(new THREE.Vector3(0, 0, 4)),
    text: `Slot ${ELLIPSE_SEMI_MAJOR.toFixed(1)} cm`,
    subText: `Left Tip → Center · W ${slotWidthMm.toFixed(1)} mm`,
    color: CAT_COLORS.slot,
    categories: ['inclined', 'angles'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(-4, -5, 10),
    labelScale: 0.8,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: eC,
    b: new THREE.Vector3(ELLIPSE_CENTER_X, ELLIPSE_CENTER_Y, ELLIPSE_SEMI_MINOR),
    text: `b = ${ELLIPSE_SEMI_MINOR.toFixed(1)} cm`,
    subText: 'Center → Front Edge',
    color: CAT_COLORS.radial,
    categories: ['radial', 'horizontal'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(8, 3, 2),
    labelScale: 0.78,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(ELLIPSE_CENTER_X, 0, 0),
    b: eC,
    text: `${ELLIPSE_CENTER_Y.toFixed(1)} cm`,
    subText: 'Center Height (x=-10)',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(-12, 0, 8),
    labelScale: 0.78,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(ELLIPSE_X_RIGHT, ELLIPSE_Y_RIGHT, 0).addScaledVector(rightNormal, 4),
    b: new THREE.Vector3(0, CONE_HEIGHT, 0).addScaledVector(rightNormal, 4),
    text: `${slantFromApex(ELLIPSE_Y_RIGHT).toFixed(1)} cm`,
    subText: 'Right Tip → Apex',
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['ellipse'],
    labelOffset: rightNormal.clone().multiplyScalar(8),
    labelScale: 0.78,
    focusedOnly: true,
  });
  addLinearDim({
    a: new THREE.Vector3(ELLIPSE_X_RIGHT, 6, 0),
    b: new THREE.Vector3(CONE_RADIUS, 6, 0),
    extA: eB,
    extB: new THREE.Vector3(CONE_RADIUS, 0, 0),
    text: `${(CONE_RADIUS - ELLIPSE_X_RIGHT).toFixed(1)} cm`,
    subText: 'From Right Rim',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(4, -5, 4),
    labelScale: 0.76,
    focusedOnly: true,
  });
  addLinearDim({
    a: new THREE.Vector3(-CONE_RADIUS, 6, 0),
    b: new THREE.Vector3(ELLIPSE_X_LEFT, 6, 0),
    text: `${(ELLIPSE_X_LEFT - -CONE_RADIUS).toFixed(1)} cm`,
    subText: 'From Left Rim',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(-8, -5, 4),
    labelScale: 0.76,
    focusedOnly: true,
  });
  // Foci pin-and-string guide! c = sqrt(a^2 - b^2)
  const focalC = Math.sqrt(ELLIPSE_SEMI_MAJOR ** 2 - ELLIPSE_SEMI_MINOR ** 2);
  const eDir = new THREE.Vector3(Math.cos(ELLIPSE_ANGLE_RAD), Math.sin(ELLIPSE_ANGLE_RAD), 0);
  const f1 = eC.clone().addScaledVector(eDir, -focalC);
  const f2 = eC.clone().addScaledVector(eDir, focalC);
  addLinearDim({
    a: f1,
    b: f2,
    text: `2c = ${(focalC * 2).toFixed(1)} cm`,
    subText: `Foci ±${focalC.toFixed(1)} (String ${ELLIPSE_MAJOR.toFixed(1)})`,
    color: CAT_COLORS.angles,
    categories: ['radial', 'inclined', 'angles'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(0, -10, 12),
    labelScale: 0.78,
    focusedOnly: true,
    showDots: true,
  });
  // Right-end vertical rise box
  addLinearDim({
    a: new THREE.Vector3(ELLIPSE_X_RIGHT, ELLIPSE_Y_LEFT, 0),
    b: eB,
    extA: eA,
    text: `Δy = ${ELLIPSE_DY.toFixed(1)} cm`,
    subText: 'Vertical Rise',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['ellipse'],
    labelOffset: new THREE.Vector3(10, 0, -4),
    labelScale: 0.78,
    focusedOnly: true,
  });

  // =========================================================================
  // 6. PARABOLA — MULTI-POINT FOCUSED DIMENSIONS & CURVE STATIONS
  // =========================================================================
  addLinearDim({
    a: new THREE.Vector3(PARABOLA_BOT_X, 2, -PARABOLA_BASE_HALF),
    b: new THREE.Vector3(PARABOLA_BOT_X, 2, PARABOLA_BASE_HALF),
    text: `W = ${PARABOLA_BASE_WIDTH.toFixed(1)} cm`,
    subText: 'Parabola Base (x=0)',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['parabola', 'base'],
    labelOffset: new THREE.Vector3(4, 3, 24),
    labelScale: 0.86,
  });

  addLinearDim({
    a: new THREE.Vector3(PARABOLA_BOT_X, 0, 20),
    b: new THREE.Vector3(PARABOLA_TOP_X, PARABOLA_TOP_Y, 20),
    extA: new THREE.Vector3(PARABOLA_BOT_X, 0, 0),
    extB: new THREE.Vector3(PARABOLA_TOP_X, PARABOLA_TOP_Y, 0),
    text: `${PARABOLA_AXIS_LEN.toFixed(1)} cm`,
    subText: `Axis · Slot ${(PARABOLA_AXIS_LEN / 2).toFixed(1)}`,
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['parabola'],
    labelOffset: new THREE.Vector3(5, 2, 12),
    labelScale: 0.86,
  });

  addLinearDim({
    a: new THREE.Vector3(PARABOLA_TOP_X, 0, -28),
    b: new THREE.Vector3(PARABOLA_TOP_X, PARABOLA_TOP_Y, -28),
    extA: new THREE.Vector3(PARABOLA_TOP_X, 0, 0),
    extB: new THREE.Vector3(PARABOLA_TOP_X, PARABOLA_TOP_Y, 0),
    text: `${PARABOLA_TOP_Y.toFixed(1)} cm`,
    subText: 'Vertex Vertical Ht',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['parabola'],
    labelOffset: new THREE.Vector3(6, 0, -4),
    labelScale: 0.84,
  });

  addAngleArc({
    center: new THREE.Vector3(PARABOLA_BOT_X, 0, 0),
    radius: 14,
    uAxis: new THREE.Vector3(1, 0, 0),
    vAxis: new THREE.Vector3(0, 1, 0),
    startAngle: 0,
    endAngle: BASE_ANGLE_RAD,
    text: `${BASE_ANGLE_DEG.toFixed(1)}°`,
    subText: 'Parallel to Left Wall',
    color: CAT_COLORS.angles,
    categories: ['angles'],
    pieces: ['parabola'],
    labelRadiusOffset: 7,
  });

  // Focused extra Parabola dimensions
  const pMid = new THREE.Vector3((PARABOLA_BOT_X + PARABOLA_TOP_X) / 2, PARABOLA_TOP_Y / 2, 0);
  const pTop = new THREE.Vector3(PARABOLA_TOP_X, PARABOLA_TOP_Y, 0);
  // Slot bottom -> mid
  addLinearDim({
    a: new THREE.Vector3(PARABOLA_BOT_X, 0, 5),
    b: pMid.clone().add(new THREE.Vector3(0, 0, 5)),
    text: `Slot ${(PARABOLA_AXIS_LEN / 2).toFixed(1)} cm`,
    subText: `Base → Mid · W ${slotWidthMm.toFixed(1)} mm`,
    color: CAT_COLORS.slot,
    categories: ['inclined', 'angles'],
    pieces: ['parabola'],
    labelOffset: new THREE.Vector3(-8, -2, 8),
    labelScale: 0.78,
    focusedOnly: true,
    showDots: true,
  });
  // Mid -> Vertex solid bridge
  addLinearDim({
    a: pMid.clone().add(new THREE.Vector3(0, 0, 5)),
    b: pTop.clone().add(new THREE.Vector3(0, 0, 5)),
    text: `${(PARABOLA_AXIS_LEN / 2).toFixed(1)} cm`,
    subText: 'Solid Above Slot',
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['parabola'],
    labelOffset: new THREE.Vector3(-8, 4, 8),
    labelScale: 0.76,
    focusedOnly: true,
    showDots: true,
  });
  // Half-base widths (±50 cm)
  addLinearDim({
    a: new THREE.Vector3(PARABOLA_BOT_X, 3, 0),
    b: new THREE.Vector3(PARABOLA_BOT_X, 3, PARABOLA_BASE_HALF),
    text: '50.0 cm',
    subText: 'Center → Front Tip',
    color: CAT_COLORS.radial,
    categories: ['horizontal', 'radial'],
    pieces: ['parabola'],
    labelOffset: new THREE.Vector3(10, 2, 0),
    labelScale: 0.76,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(PARABOLA_BOT_X, 3, -PARABOLA_BASE_HALF),
    b: new THREE.Vector3(PARABOLA_BOT_X, 3, 0),
    text: '50.0 cm',
    subText: 'Back Tip → Center',
    color: CAT_COLORS.radial,
    categories: ['horizontal', 'radial'],
    pieces: ['parabola'],
    labelOffset: new THREE.Vector3(10, 2, 0),
    labelScale: 0.76,
    focusedOnly: true,
    showDots: true,
  });
  // Vertex horizontal offset from center (25 cm) & from right rim (25 cm)
  addLinearDim({
    a: new THREE.Vector3(0, PARABOLA_TOP_Y + 6, 0),
    b: new THREE.Vector3(PARABOLA_TOP_X, PARABOLA_TOP_Y + 6, 0),
    extA: new THREE.Vector3(0, PARABOLA_TOP_Y, 0),
    extB: pTop,
    text: '25.0 cm',
    subText: 'Axis → Vertex (X)',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['parabola'],
    labelOffset: new THREE.Vector3(0, 4, 0),
    labelScale: 0.78,
    focusedOnly: true,
  });
  addLinearDim({
    a: new THREE.Vector3(PARABOLA_TOP_X, 0, 0).addScaledVector(rightNormal, 4),
    b: new THREE.Vector3(0, CONE_HEIGHT, 0).addScaledVector(rightNormal, 4),
    text: `${slantFromApex(PARABOLA_TOP_Y).toFixed(1)} cm`,
    subText: 'Vertex → Apex',
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['parabola'],
    labelOffset: rightNormal.clone().multiplyScalar(8),
    labelScale: 0.78,
    focusedOnly: true,
  });
  // Curve plotting width stations at 25%, 50%, 75% up the slope!
  [0.25, 0.5, 0.75].forEach((frac) => {
    const vLen = PARABOLA_AXIS_LEN * frac;
    const halfW = PARABOLA_BASE_HALF * Math.sqrt(1 - frac);
    const sx = PARABOLA_BOT_X + vLen * Math.sin(HALF_APEX_RAD);
    const sy = vLen * Math.cos(HALF_APEX_RAD);
    addLinearDim({
      a: new THREE.Vector3(sx, sy, -halfW),
      b: new THREE.Vector3(sx, sy, halfW),
      text: `W ${(halfW * 2).toFixed(1)} cm`,
      subText: `v = ${vLen.toFixed(1)} · ±${halfW.toFixed(1)}`,
      color: CAT_COLORS.horizontal,
      categories: ['horizontal'],
      pieces: ['parabola'],
      labelOffset: new THREE.Vector3(8, 2, frac === 0.5 ? halfW * 0.55 : -halfW * 0.4),
      labelScale: 0.74,
      focusedOnly: true,
      showDots: true,
    });
  });

  // =========================================================================
  // 7. HYPERBOLA — MULTI-POINT FOCUSED DIMENSIONS & CURVE STATIONS
  // =========================================================================
  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X, 2, -HYPERBOLA_BASE_HALF),
    b: new THREE.Vector3(HYPERBOLA_X, 2, HYPERBOLA_BASE_HALF),
    text: `W = ${HYPERBOLA_BASE_WIDTH.toFixed(1)} cm`,
    subText: 'Hyperbola Base',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['hyperbola', 'base'],
    labelOffset: new THREE.Vector3(8, 3, 18),
    labelScale: 0.84,
  });

  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X + 6, 0, 18),
    b: new THREE.Vector3(HYPERBOLA_X + 6, HYPERBOLA_HEIGHT, 18),
    extA: new THREE.Vector3(HYPERBOLA_X, 0, 18),
    extB: new THREE.Vector3(HYPERBOLA_X, HYPERBOLA_HEIGHT, 0),
    text: `${HYPERBOLA_HEIGHT.toFixed(1)} cm`,
    subText: `Peak Ht · Slot ${(HYPERBOLA_HEIGHT / 2).toFixed(1)}`,
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['hyperbola'],
    labelOffset: new THREE.Vector3(10, 0, 2),
    labelScale: 0.84,
  });

  addLinearDim({
    a: new THREE.Vector3(0, 1.0, 24),
    b: new THREE.Vector3(HYPERBOLA_X, 1.0, 24),
    extA: new THREE.Vector3(0, 1.0, 0),
    extB: new THREE.Vector3(HYPERBOLA_X, 1.0, 0),
    text: '35.0 cm',
    subText: 'From Center (x=0)',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal', 'angles'],
    pieces: ['hyperbola', 'base'],
    labelOffset: new THREE.Vector3(0, 4.0, 2),
    labelScale: 0.82,
  });

  const rightSq = [
    new THREE.Vector3(HYPERBOLA_X, 0, 6),
    new THREE.Vector3(HYPERBOLA_X, 6, 6),
    new THREE.Vector3(HYPERBOLA_X, 6, 0),
  ];
  const hypAngleGrp = new THREE.Group();
  hypAngleGrp.add(makeLine(rightSq, CAT_COLORS.angles, false, 0.9));
  const hypAngLbl = makeLabelSprite('90.0°', 'Vertical Cut', CAT_COLORS.angles, 0.78);
  hypAngLbl.position.set(HYPERBOLA_X + 6, 9, 10);
  hypAngleGrp.add(hypAngLbl);
  root.add(hypAngleGrp);
  items.push({ group: hypAngleGrp, categories: ['angles'], pieces: ['hyperbola'], complexity: 'basic' });

  // Focused extra Hyperbola dimensions
  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X, 1.0, -24),
    b: new THREE.Vector3(CONE_RADIUS, 1.0, -24),
    extA: new THREE.Vector3(HYPERBOLA_X, 1.0, 0),
    extB: new THREE.Vector3(CONE_RADIUS, 1.0, 0),
    text: '15.0 cm',
    subText: 'From Right Rim',
    color: CAT_COLORS.horizontal,
    categories: ['horizontal'],
    pieces: ['hyperbola'],
    labelOffset: new THREE.Vector3(6, 4.0, -2),
    labelScale: 0.8,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X, 0, 3),
    b: new THREE.Vector3(HYPERBOLA_X, HYPERBOLA_HEIGHT / 2, 3),
    text: `Slot ${(HYPERBOLA_HEIGHT / 2).toFixed(1)} cm`,
    subText: `W = ${slotWidthMm.toFixed(1)} mm`,
    color: CAT_COLORS.slot,
    categories: ['vertical', 'angles'],
    pieces: ['hyperbola'],
    labelOffset: new THREE.Vector3(11, -1, 6),
    labelScale: 0.78,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X, HYPERBOLA_HEIGHT / 2, 3),
    b: new THREE.Vector3(HYPERBOLA_X, HYPERBOLA_HEIGHT, 3),
    text: `${(HYPERBOLA_HEIGHT / 2).toFixed(1)} cm`,
    subText: 'Solid Above Slot',
    color: CAT_COLORS.vertical,
    categories: ['vertical'],
    pieces: ['hyperbola'],
    labelOffset: new THREE.Vector3(11, 2, 6),
    labelScale: 0.76,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X, 3, 0),
    b: new THREE.Vector3(HYPERBOLA_X, 3, HYPERBOLA_BASE_HALF),
    text: `${HYPERBOLA_BASE_HALF.toFixed(1)} cm`,
    subText: 'Half-Base (Front)',
    color: CAT_COLORS.radial,
    categories: ['horizontal', 'radial'],
    pieces: ['hyperbola'],
    labelOffset: new THREE.Vector3(10, 2.5, 0),
    labelScale: 0.76,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X, 3, -HYPERBOLA_BASE_HALF),
    b: new THREE.Vector3(HYPERBOLA_X, 3, 0),
    text: `${HYPERBOLA_BASE_HALF.toFixed(1)} cm`,
    subText: 'Half-Base (Back)',
    color: CAT_COLORS.radial,
    categories: ['horizontal', 'radial'],
    pieces: ['hyperbola'],
    labelOffset: new THREE.Vector3(10, 2.5, 0),
    labelScale: 0.76,
    focusedOnly: true,
    showDots: true,
  });
  addLinearDim({
    a: new THREE.Vector3(HYPERBOLA_X, HYPERBOLA_HEIGHT, 0).addScaledVector(rightNormal, 4),
    b: new THREE.Vector3(0, CONE_HEIGHT, 0).addScaledVector(rightNormal, 4),
    text: `${slantFromApex(HYPERBOLA_HEIGHT).toFixed(1)} cm`,
    subText: 'Peak → Apex (Slant)',
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['hyperbola'],
    labelOffset: rightNormal.clone().multiplyScalar(8),
    labelScale: 0.78,
    focusedOnly: true,
  });
  addLinearDim({
    a: new THREE.Vector3(CONE_RADIUS, 0, 0).addScaledVector(rightNormal, 4),
    b: new THREE.Vector3(HYPERBOLA_X, HYPERBOLA_HEIGHT, 0).addScaledVector(rightNormal, 4),
    text: `${slantFromBase(HYPERBOLA_HEIGHT).toFixed(1)} cm`,
    subText: 'Base Rim → Peak',
    color: CAT_COLORS.inclined,
    categories: ['inclined'],
    pieces: ['hyperbola'],
    labelOffset: rightNormal.clone().multiplyScalar(8),
    labelScale: 0.78,
    focusedOnly: true,
  });
  // Curve width stations at y = 10, 15 (slot top), 20 cm
  [10, 15, 20].forEach((hy) => {
    const halfW = Math.sqrt((CONE_RADIUS - 0.5 * hy) ** 2 - HYPERBOLA_X ** 2);
    addLinearDim({
      a: new THREE.Vector3(HYPERBOLA_X, hy, -halfW),
      b: new THREE.Vector3(HYPERBOLA_X, hy, halfW),
      text: `W ${(halfW * 2).toFixed(1)} cm`,
      subText: `y = ${hy} cm · ±${halfW.toFixed(1)}`,
      color: CAT_COLORS.horizontal,
      categories: ['horizontal'],
      pieces: ['hyperbola'],
      labelOffset: new THREE.Vector3(9, 2, hy === 15 ? -halfW * 0.8 : halfW * 0.65),
      labelScale: 0.74,
      focusedOnly: true,
      showDots: true,
    });
  });

  function isItemVisible(
    item: DimensionItem,
    category: DimensionCategory,
    focusedPiece: PieceId | 'all',
    dimensionsVisible: boolean,
    detailLevel: DimensionDetailLevel
  ): boolean {
    if (!dimensionsVisible || category === 'off') return false;
    if (detailLevel === 'basic' && item.complexity === 'complex') return false;
    if (item.focusedOnly && focusedPiece === 'all') return false;
    const pieceMatch = focusedPiece === 'all' || item.pieces.includes(focusedPiece);
    if (!pieceMatch) return false;
    if (focusedPiece !== 'all' && (category === 'overall' || category === 'all')) return true;
    return category === 'all' || item.categories.includes(category);
  }

  function updateVisibility(
    category: DimensionCategory,
    focusedPiece: PieceId | 'all',
    dimensionsVisible: boolean,
    detailLevel: DimensionDetailLevel
  ) {
    for (const item of items) {
      item.group.visible = isItemVisible(item, category, focusedPiece, dimensionsVisible, detailLevel);
    }
  }

  function getVisibleCount(
    category: DimensionCategory,
    focusedPiece: PieceId | 'all',
    dimensionsVisible: boolean,
    detailLevel: DimensionDetailLevel
  ): number {
    return items.reduce(
      (n, it) => n + (isItemVisible(it, category, focusedPiece, dimensionsVisible, detailLevel) ? 1 : 0),
      0
    );
  }

  return {
    root,
    items,
    updateVisibility,
    getVisibleCount,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
