import { Download, Printer, X } from 'lucide-react';
import {
  BASE_ANGLE_DEG,
  buildFullBlueprintSVG,
  CIRCLE_RADIUS,
  CIRCLE_Y,
  COLOR_PALETTES,
  CONE_HEIGHT,
  CONE_RADIUS,
  createCircleShape,
  createEllipseShape,
  createHyperbolaShape,
  createParabolaShape,
  ELLIPSE_ANGLE_DEG,
  ELLIPSE_MAJOR,
  ELLIPSE_MINOR,
  FULL_APEX_DEG,
  getPieceSpecs,
  getTriangleSlots,
  HALF_APEX_DEG,
  HYPERBOLA_BASE_HALF,
  HYPERBOLA_HEIGHT,
  HYPERBOLA_PLOT_POINTS,
  HYPERBOLA_X,
  MaterialFinish,
  PARABOLA_AXIS_LEN,
  PARABOLA_BASE_HALF,
  PARABOLA_PLOT_POINTS,
  PieceId,
  SLANT_HEIGHT,
  slantFromApex,
} from '../conicMath';

interface BlueprintSheetModalProps {
  open: boolean;
  initialTab: 'blueprint' | 'cutlist';
  thicknessMm: number;
  kerfMm: number;
  finish: MaterialFinish;
  onClose: () => void;
  onTabChange: (tab: 'blueprint' | 'cutlist') => void;
}

const PIECE_ORDER: PieceId[] = ['base', 'triangle', 'circle', 'ellipse', 'parabola', 'hyperbola'];

function shapeToSvgPath(pts: { x: number; y: number }[], ox: number, oy: number, scale = 1, flipY = true): string {
  return (
    pts
      .map((p, i) => {
        const sx = ox + p.x * scale;
        const sy = flipY ? oy - p.y * scale : oy + p.y * scale;
        return `${i === 0 ? 'M' : 'L'} ${sx.toFixed(2)} ${sy.toFixed(2)}`;
      })
      .join(' ') + ' Z'
  );
}

export default function BlueprintSheetModal({
  open,
  initialTab,
  thicknessMm,
  kerfMm,
  finish,
  onClose,
  onTabChange,
}: BlueprintSheetModalProps) {
  if (!open) return null;

  const slotW = (thicknessMm + kerfMm) / 10;
  const slotWidthMm = thicknessMm + kerfMm;
  const specs = getPieceSpecs(thicknessMm, kerfMm, finish);
  const slots = getTriangleSlots(slotW);
  const palette = COLOR_PALETTES[finish];

  const totalAreaCm2 = PIECE_ORDER.reduce((sum, id) => sum + specs[id].areaCm2, 0);
  const totalAreaM2 = totalAreaCm2 / 10000;

  const handleDownloadSvg = () => {
    const svg = buildFullBlueprintSVG(thicknessMm, kerfMm);
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `conic-sections-100cm-${thicknessMm.toFixed(1)}mm-blueprint.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Generate exact local SVG paths for individual piece blueprint cards
  const triPts = [
    { x: -CONE_RADIUS, y: 0 },
    { x: CONE_RADIUS, y: 0 },
    ...slots.flatMap((s) => [
      { x: s.entry[0], y: s.entry[1] },
      { x: s.innerA[0], y: s.innerA[1] },
      { x: s.innerB[0], y: s.innerB[1] },
      { x: s.exit[0], y: s.exit[1] },
    ]),
    { x: 0, y: CONE_HEIGHT },
  ];
  const cirPts = createCircleShape(slotW).getPoints(72);
  const ellPts = createEllipseShape(slotW).getPoints(80);
  const parPts = createParabolaShape(slotW).getPoints(80);
  const hypPts = createHyperbolaShape(slotW).getPoints(80);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6 print-only-sheet"
      role="dialog"
      aria-modal="true"
      aria-label="Fabrication Blueprint and Cutting Dimensions"
    >
      <div className="relative flex flex-col w-full max-w-[1180px] max-h-[92vh] bg-[#faf8f4] text-[#1c1b18] rounded-xl shadow-2xl border border-[#1c1b18]/15 overflow-hidden">
        {/* Top Modal Header */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#1c1b18]/10 bg-[#f3efe8]">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-[#1c1b18]">
              1:1 Fabrication Sheet & Cutting Blueprint
            </h2>
            <p className="text-xs text-[#575349] mt-0.5 tabular-nums">
              Cone Ø100.0 × 100.0 cm · Board thickness {thicknessMm.toFixed(1)} mm · Slot cut width{' '}
              {slotWidthMm.toFixed(1)} mm ({slotW.toFixed(2)} cm) · Total board area {totalAreaM2.toFixed(2)} m²
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center p-1 bg-[#1c1b18]/6 rounded-lg">
              <button
                type="button"
                onClick={() => onTabChange('blueprint')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  initialTab === 'blueprint'
                    ? 'bg-[#faf8f4] text-[#1c1b18] shadow-sm'
                    : 'text-[#575349] hover:text-[#1c1b18]'
                }`}
              >
                2D Blueprints
              </button>
              <button
                type="button"
                onClick={() => onTabChange('cutlist')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  initialTab === 'cutlist'
                    ? 'bg-[#faf8f4] text-[#1c1b18] shadow-sm'
                    : 'text-[#575349] hover:text-[#1c1b18]'
                }`}
              >
                Cut List & Coordinates
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadSvg}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#1c1b18] text-[#faf8f4] rounded-lg hover:bg-[#32302b] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download SVG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#1c1b18]/20 text-[#1c1b18] rounded-lg hover:bg-[#1c1b18]/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close blueprint modal"
              className="p-2 text-[#575349] hover:text-[#1c1b18] hover:bg-[#1c1b18]/8 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Content */}
        <div className="flex-1 overflow-y-auto studio-scroll p-6 space-y-6">
          {initialTab === 'blueprint' ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {/* 1. Base Disc */}
                <div className="border border-[#4a3424]/12 rounded-lg bg-[#fafbfa] p-4">
                  <div className="flex items-baseline justify-between mb-2">
                    <h3 className="font-display text-sm font-bold text-[#4a3424]">1. Base Disc</h3>
                    <span className="font-mono text-[11px] text-[#5c4a3c]">Ø100.0 cm</span>
                  </div>
                  <svg viewBox="-66 -66 132 132" className="w-full aspect-square bg-[#f4f5f4] border border-[#4a3424]/12 rounded">
                    <circle cx="0" cy="0" r={CONE_RADIUS} fill={palette.base.face + '58'} stroke={palette.base.faceAccent} strokeWidth="1.2" />
                    <line x1="-50" y1="0" x2="50" y2="0" stroke="#6f4e37" strokeWidth="0.7" strokeDasharray="3 2" />
                    <line x1="0" y1="-50" x2="0" y2="50" stroke="#4f7942" strokeWidth="0.7" strokeDasharray="3 2" />
                    <line x1={HYPERBOLA_X} y1={-HYPERBOLA_BASE_HALF} x2={HYPERBOLA_X} y2={HYPERBOLA_BASE_HALF} stroke="#6f4e37" strokeWidth="0.8" strokeDasharray="3 2" />
                    <text x="0" y="-54" textAnchor="middle" fontSize="5" fontFamily="IBM Plex Mono" fill="#4a3424">Ø 100.0 cm (R = 50.0)</text>
                    <text x="-4" y="42" textAnchor="end" fontSize="4.2" fontFamily="IBM Plex Mono" fill="#4f7942">x=0</text>
                    <text x={HYPERBOLA_X - 2} y="-22" textAnchor="end" fontSize="4.2" fontFamily="IBM Plex Mono" fill="#6f4e37">x=+35</text>
                  </svg>
                  <p className="text-[11px] text-[#5c4a3c] mt-2 leading-relaxed">
                    Flat foundation disc. Mark Triangle along X-axis, Parabola at x=0 cm, and Hyperbola at x=+35 cm (15 cm from rim).
                  </p>
                </div>

                {/* 2. Central Triangle */}
                <div className="border border-[#4a3424]/12 rounded-lg bg-[#fafbfa] p-4">
                  <div className="flex items-baseline justify-between mb-2">
                    <h3 className="font-display text-sm font-bold text-[#4a3424]">2. Central Triangle</h3>
                    <span className="font-mono text-[11px] text-[#5c4a3c]">100 × 100 cm</span>
                  </div>
                  <svg viewBox="-68 -114 146 130" className="w-full aspect-square bg-[#f4f5f4] border border-[#4a3424]/12 rounded">
                    <path d={shapeToSvgPath(triPts, 0, 0)} fill={palette.triangle.face + '3a'} stroke={palette.triangle.face} strokeWidth="1.1" />
                    <line x1="0" y1="0" x2="0" y2="-100" stroke="#4a3424" strokeWidth="0.5" strokeDasharray="2.5 2" />
                    <text x="0" y="9" textAnchor="middle" fontSize="4.8" fontFamily="IBM Plex Mono" fill="#4a3424">Base 100.0 cm</text>
                    <text x="-56" y="-50" textAnchor="middle" fontSize="4.6" fontFamily="IBM Plex Mono" fill="#6f4e37" transform="rotate(-90 -56 -50)">Height 100.0 cm</text>
                    <text x="-31" y="-56" textAnchor="middle" fontSize="4.4" fontFamily="IBM Plex Mono" fill="#4f7942" transform="rotate(-63.4 -31 -56)">Slant {SLANT_HEIGHT.toFixed(1)} cm</text>
                    <text x="22" y={-CIRCLE_Y + 1} fontSize="4" fontFamily="IBM Plex Mono" fill="#4f7942">C {slantFromApex(CIRCLE_Y).toFixed(1)}</text>
                    <text x="31" y={-58 + 1} fontSize="4" fontFamily="IBM Plex Mono" fill="#6f4e37">E {slantFromApex(58).toFixed(1)}</text>
                    <text x="34" y={-50 + 2} fontSize="4" fontFamily="IBM Plex Mono" fill="#4f7942">P {slantFromApex(50).toFixed(1)}</text>
                    <text x="41" y={-30 + 2} fontSize="4" fontFamily="IBM Plex Mono" fill="#6f4e37">H {slantFromApex(30).toFixed(1)}</text>
                    <text x="-28" y="-5" fontSize="4" fontFamily="IBM Plex Mono" fill="#4f7942">{BASE_ANGLE_DEG.toFixed(1)}°</text>
                  </svg>
                  <p className="text-[11px] text-[#5c4a3c] mt-2 leading-relaxed">
                    Apex {FULL_APEX_DEG.toFixed(1)}° (±{HALF_APEX_DEG.toFixed(1)}°). Four right-edge slots measured from Apex, each {slotWidthMm.toFixed(1)} mm wide.
                  </p>
                </div>

                {/* 3. Circle */}
                <div className="border border-[#4a3424]/12 rounded-lg bg-[#fafbfa] p-4">
                  <div className="flex items-baseline justify-between mb-2">
                    <h3 className="font-display text-sm font-bold text-[#4a3424]">3. Circle</h3>
                    <span className="font-mono text-[11px] text-[#5c4a3c]">Ø28.0 cm</span>
                  </div>
                  <svg viewBox="-22 -22 44 44" className="w-full aspect-square bg-[#f4f5f4] border border-[#4a3424]/12 rounded">
                    <path d={shapeToSvgPath(cirPts, 0, 0)} fill={palette.circle.face + '42'} stroke={palette.circle.face} strokeWidth="0.55" />
                    <line x1="-14" y1="0" x2="14" y2="0" stroke="#4a3424" strokeWidth="0.22" strokeDasharray="1.2 1" />
                    <text x="0" y="18.2" textAnchor="middle" fontSize="2.2" fontFamily="IBM Plex Mono" fill="#4a3424">Ø {(CIRCLE_RADIUS * 2).toFixed(1)} cm · R = {CIRCLE_RADIUS.toFixed(1)} cm</text>
                    <text x="-7" y="-2.2" textAnchor="middle" fontSize="1.9" fontFamily="IBM Plex Mono" fill="#4f7942">Slot 14.0</text>
                  </svg>
                  <p className="text-[11px] text-[#5c4a3c] mt-2 leading-relaxed">
                    Horizontal section at height {CIRCLE_Y} cm. Slot runs from left rim straight to center (14.0 cm × {slotWidthMm.toFixed(1)} mm).
                  </p>
                </div>

                {/* 4. Ellipse */}
                <div className="border border-[#4a3424]/12 rounded-lg bg-[#fafbfa] p-4">
                  <div className="flex items-baseline justify-between mb-2">
                    <h3 className="font-display text-sm font-bold text-[#4a3424]">4. Ellipse</h3>
                    <span className="font-mono text-[11px] text-[#5c4a3c]">73.8 × 58.7 cm</span>
                  </div>
                  <svg viewBox="-48 -42 96 84" className="w-full aspect-square bg-[#f4f5f4] border border-[#4a3424]/12 rounded">
                    <path d={shapeToSvgPath(ellPts, 0, 0)} fill={palette.ellipse.face + '58'} stroke={palette.ellipse.faceAccent} strokeWidth="0.9" />
                    <line x1="-36.9" y1="0" x2="36.9" y2="0" stroke="#4a3424" strokeWidth="0.35" strokeDasharray="2 1.6" />
                    <line x1="0" y1="-29.3" x2="0" y2="29.3" stroke="#4a3424" strokeWidth="0.35" strokeDasharray="2 1.6" />
                    <text x="0" y="-33" textAnchor="middle" fontSize="4.1" fontFamily="IBM Plex Mono" fill="#4a3424">2a = {ELLIPSE_MAJOR.toFixed(2)} cm</text>
                    <text x="0" y="36" textAnchor="middle" fontSize="4.0" fontFamily="IBM Plex Mono" fill="#4f7942">2b = {ELLIPSE_MINOR.toFixed(2)} cm · Tilt {ELLIPSE_ANGLE_DEG.toFixed(1)}°</text>
                    <text x="-18" y="-4" textAnchor="middle" fontSize="3.6" fontFamily="IBM Plex Mono" fill="#6f4e37">Slot 36.89</text>
                  </svg>
                  <p className="text-[11px] text-[#5c4a3c] mt-2 leading-relaxed">
                    Inclined {ELLIPSE_ANGLE_DEG.toFixed(2)}°. Draw using pin-and-string foci (c = 22.34 cm from center) or plot axes a=36.89, b=29.34 cm.
                  </p>
                </div>

                {/* 5. Parabola */}
                <div className="border border-[#4a3424]/12 rounded-lg bg-[#fafbfa] p-4">
                  <div className="flex items-baseline justify-between mb-2">
                    <h3 className="font-display text-sm font-bold text-[#4a3424]">5. Parabola</h3>
                    <span className="font-mono text-[11px] text-[#5c4a3c]">100.0 × 55.9 cm</span>
                  </div>
                  <svg viewBox="-62 -68 124 84" className="w-full aspect-square bg-[#f4f5f4] border border-[#4a3424]/12 rounded">
                    <path d={shapeToSvgPath(parPts, 0, 0)} fill={palette.parabola.face + '42'} stroke={palette.parabola.face} strokeWidth="1.0" />
                    <line x1="0" y1="0" x2="0" y2={-PARABOLA_AXIS_LEN} stroke="#4a3424" strokeWidth="0.4" strokeDasharray="2 1.8" />
                    <text x="0" y="9" textAnchor="middle" fontSize="4.8" fontFamily="IBM Plex Mono" fill="#4a3424">Base 100.0 cm (±50)</text>
                    <text x="0" y="-59.5" textAnchor="middle" fontSize="4.4" fontFamily="IBM Plex Mono" fill="#4f7942">Axis {PARABOLA_AXIS_LEN.toFixed(2)} cm (Tilt 63.4°)</text>
                    <text x="15" y="-14" fontSize="4.2" fontFamily="IBM Plex Mono" fill="#6f4e37">Slot 27.95</text>
                  </svg>
                  <p className="text-[11px] text-[#5c4a3c] mt-2 leading-relaxed">
                    Base edge sits at x=0 cm. Slot cuts straight up 27.95 cm from base midpoint. Optional 63.4° bottom bevel for flush seating.
                  </p>
                </div>

                {/* 6. Hyperbola */}
                <div className="border border-[#4a3424]/12 rounded-lg bg-[#fafbfa] p-4">
                  <div className="flex items-baseline justify-between mb-2">
                    <h3 className="font-display text-sm font-bold text-[#4a3424]">6. Hyperbola</h3>
                    <span className="font-mono text-[11px] text-[#5c4a3c]">71.4 × 30.0 cm</span>
                  </div>
                  <svg viewBox="-46 -44 92 60" className="w-full aspect-square bg-[#f4f5f4] border border-[#4a3424]/12 rounded">
                    <path d={shapeToSvgPath(hypPts, 0, 0)} fill={palette.hyperbola.face + '42'} stroke={palette.hyperbola.face} strokeWidth="0.85" />
                    <line x1="0" y1="0" x2="0" y2={-HYPERBOLA_HEIGHT} stroke="#4a3424" strokeWidth="0.35" strokeDasharray="2 1.6" />
                    <text x="0" y="7.5" textAnchor="middle" fontSize="4.2" fontFamily="IBM Plex Mono" fill="#4a3424">Base 71.41 cm (±35.71)</text>
                    <text x="0" y="-33.5" textAnchor="middle" fontSize="4.0" fontFamily="IBM Plex Mono" fill="#6f4e37">Height {HYPERBOLA_HEIGHT.toFixed(1)} cm (90°)</text>
                    <text x="12" y="-8.5" fontSize="3.6" fontFamily="IBM Plex Mono" fill="#4f7942">Slot 15.0</text>
                  </svg>
                  <p className="text-[11px] text-[#5c4a3c] mt-2 leading-relaxed">
                    Vertical cut placed at x = +35.0 cm (15.0 cm inside rim). Slot runs 15.0 cm up from center of flat base.
                  </p>
                </div>
              </div>

              {/* Quick curve coordinate tables for freehand cardboard layout */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="border border-[#1c1b18]/12 rounded-lg bg-white p-4">
                  <h4 className="font-display text-sm font-bold text-[#1c1b18] mb-2">
                    Parabola Curve Plot Offsets (measure ±u from center, v up from base)
                  </h4>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-x-3 gap-y-2 text-[11px] font-mono tabular-nums">
                    {PARABOLA_PLOT_POINTS.map((pt) => (
                      <div key={pt.u} className="border-b border-[#1c1b18]/8 pb-1">
                        <div className="text-[#6b665b]">u = ±{pt.u}</div>
                        <div className="font-semibold text-[#1c1b18]">v = {pt.v.toFixed(1)} cm</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-[#1c1b18]/12 rounded-lg bg-white p-4">
                  <h4 className="font-display text-sm font-bold text-[#1c1b18] mb-2">
                    Hyperbola Curve Plot Offsets (measure ±u from center, v up from base)
                  </h4>
                  <div className="grid grid-cols-4 gap-x-3 gap-y-2 text-[11px] font-mono tabular-nums">
                    {HYPERBOLA_PLOT_POINTS.map((pt) => (
                      <div key={pt.u} className="border-b border-[#1c1b18]/8 pb-1">
                        <div className="text-[#6b665b]">u = ±{pt.u === HYPERBOLA_BASE_HALF ? pt.u.toFixed(1) : pt.u}</div>
                        <div className="font-semibold text-[#1c1b18]">v = {pt.v.toFixed(1)} cm</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-6">
              {/* Board thickness & slot summary banner */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border border-[#1c1b18]/12 rounded-lg bg-white p-4">
                <div>
                  <div className="text-[11px] text-[#575349]">Overall Cone Envelope</div>
                  <div className="font-mono text-base font-semibold tabular-nums">Ø100 × 100 cm</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#575349]">Chosen Board Thickness</div>
                  <div className="font-mono text-base font-semibold tabular-nums">{thicknessMm.toFixed(1)} mm</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#575349]">Half-Lap Slot Width</div>
                  <div className="font-mono text-base font-semibold tabular-nums">{slotWidthMm.toFixed(1)} mm</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#575349]">Total Cardboard Area</div>
                  <div className="font-mono text-base font-semibold tabular-nums">{totalAreaM2.toFixed(2)} m²</div>
                </div>
              </div>

              {PIECE_ORDER.map((id) => {
                const s = specs[id];
                return (
                  <div key={id} className="border border-[#1c1b18]/12 rounded-lg bg-white overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#f5f2ec] border-b border-[#1c1b18]/8">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-3 h-3 rounded-sm shrink-0 border border-black/15"
                          style={{ backgroundColor: s.swatch }}
                        />
                        <h3 className="font-display text-sm font-bold text-[#4a3424]">{s.name}</h3>
                        <span className="text-xs font-medium text-[#4f7942]">{s.colorName}</span>
                        <span className="text-xs text-[#5c4a3c]">· {s.subtitle}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#575349] tabular-nums">
                        Sheet bounding box: {s.boundingBoxCm[0].toFixed(1)} × {s.boundingBoxCm[1].toFixed(1)} cm
                      </span>
                    </div>
                    <div className="p-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 text-xs">
                        {s.cutRows.map((row) => (
                          <div key={row.label} className="flex items-baseline justify-between gap-2 border-b border-[#1c1b18]/7 py-1.5">
                            <span className="text-[#575349]">{row.label}</span>
                            <span className="font-mono font-semibold text-[#1c1b18] tabular-nums text-right">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-[#4a463d] mt-3 leading-relaxed">
                        <strong className="font-semibold text-[#1c1b18]">Assembly: </strong>
                        {s.assemblyNote}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Helpful cardboard thickness guide */}
              <div className="border border-[#1c1b18]/12 rounded-lg bg-[#f3efe8] p-4 text-xs text-[#3f3c35] leading-relaxed">
                <h4 className="font-display text-sm font-bold text-[#1c1b18] mb-1">
                  Recommended Thickness Guide for a 100 × 100 cm Model
                </h4>
                <p>
                  Because a 1-meter tall model spans a full 100 cm base, <strong>7–10 mm double-wall corrugated board (BC-flute)</strong> or{' '}
                  <strong>8–12 mm rigid display foamcore / honeycomb board</strong> gives the best rigidity without sagging. Use{' '}
                  <strong>+0.5 mm clearance (kerf)</strong> for hand-cutting with a utility knife so interlocking joints slide smoothly without tearing the kraft liner. Adjust the thickness slider in the main 3D view at any time — every slot width updates live.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
