import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  Layers,
  Move,
  RotateCcw,
  RotateCw,
  Ruler,
  Sliders,
  Sun,
  Table2,
} from 'lucide-react';
import BlueprintSheetModal from './components/BlueprintSheetModal';
import ConicScene, { CameraPreset, InteractionMode, LightingPreset } from './components/ConicScene';
import {
  COLOR_PALETTES,
  DimensionCategory,
  getPieceSpecs,
  MaterialFinish,
  PieceId,
} from './conicMath';
import { DimensionDetailLevel } from './dimensions3d';

type DockTab = 'model' | 'dimensions' | 'move' | 'lighting' | 'camera';

const PIECE_IDS: { id: PieceId | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'base', label: 'Base' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'circle', label: 'Circle' },
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'parabola', label: 'Parabola' },
  { id: 'hyperbola', label: 'Hyperbola' },
];

const DIM_CATS: { id: DimensionCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'overall', label: 'Overall' },
  { id: 'horizontal', label: 'Horizontal' },
  { id: 'vertical', label: 'Vertical' },
  { id: 'inclined', label: 'Inclined' },
  { id: 'radial', label: 'Ø / Radius' },
  { id: 'angles', label: 'Angles & Slots' },
];

const FINISH_OPTIONS: { id: MaterialFinish; label: string }[] = [
  { id: 'colored', label: 'Classic Trio' },
  { id: 'kraft', label: 'Botanical Spine' },
  { id: 'plywood', label: 'Fern Foundation' },
];

const LIGHTING_OPTIONS: { id: LightingPreset; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'workshop', label: 'Workshop' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'soft', label: 'Soft' },
];

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'hero', label: '3/4 Hero' },
  { id: 'front', label: 'Front' },
  { id: 'top', label: 'Top Plan' },
  { id: 'right', label: 'Right' },
  { id: 'left', label: 'Left' },
  { id: 'joint', label: 'Close-Up Joint' },
];

export default function App() {
  const [thicknessMm, setThicknessMm] = useState(8);
  const [kerfEnabled, setKerfEnabled] = useState(true);
  const [finish, setFinish] = useState<MaterialFinish>('colored');
  const [explode, setExplode] = useState(0);

  // Dimension visibility controls: Hide All + Basic vs Complex
  const [dimensionsVisible, setDimensionsVisible] = useState(true);
  const [dimensionDetailLevel, setDimensionDetailLevel] = useState<DimensionDetailLevel>('complex');
  const [dimensionCategory, setDimensionCategory] = useState<DimensionCategory>('overall');
  const [focusedPiece, setFocusedPiece] = useState<PieceId | 'all'>('all');

  // Workspace model movement controls
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('orbit');
  const [modelOffset, setModelOffset] = useState<[number, number, number]>([0, 0, 0]);

  const [showGhostCone, setShowGhostCone] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('studio');
  const [keyAzimuthDeg, setKeyAzimuthDeg] = useState(38);
  const [keyIntensity, setKeyIntensity] = useState(2.1);
  const [shadowsEnabled, setShadowsEnabled] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [cameraPresetRequest, setCameraPresetRequest] = useState<{ preset: CameraPreset; seq: number } | null>(null);

  const [dockOpen, setDockOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<DockTab>('model');
  const [sheetModal, setSheetModal] = useState<{ open: boolean; tab: 'blueprint' | 'cutlist' }>({
    open: false,
    tab: 'blueprint',
  });
  const [contextLost, setContextLost] = useState(false);

  const kerfMm = kerfEnabled ? 0.5 : 0;
  const specs = useMemo(() => getPieceSpecs(thicknessMm, kerfMm, finish), [thicknessMm, kerfMm, finish]);
  const pieceList = useMemo(
    () =>
      PIECE_IDS.map((item) => ({
        ...item,
        color: item.id === 'all' ? undefined : COLOR_PALETTES[finish][item.id].swatch,
      })),
    [finish]
  );
  const isDarkBg = lightingPreset === 'gallery';
  const modelMoved = modelOffset[0] !== 0 || modelOffset[1] !== 0 || modelOffset[2] !== 0;

  const triggerCamera = (preset: CameraPreset) => {
    setCameraPresetRequest((prev) => ({ preset, seq: (prev?.seq ?? 0) + 1 }));
  };

  // Keyboard shortcuts: H = hide/show panel, D = hide/show dims, Esc = close modal / unfocus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockOpen((v) => !v);
      } else if (e.key === 'd' || e.key === 'D') {
        setDimensionsVisible((v) => !v);
      } else if (e.key === 'Escape') {
        if (sheetModal.open) setSheetModal((s) => ({ ...s, open: false }));
        else if (focusedPiece !== 'all') setFocusedPiece('all');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetModal.open, focusedPiece]);

  const handleSelectPieceFrom3D = (id: PieceId) => {
    setFocusedPiece((prev) => (prev === id ? 'all' : id));
  };

  const selectedSpec = focusedPiece !== 'all' ? specs[focusedPiece] : null;

  // Solid / translucent rgba surfaces harmonized to Fern Green, Coffee Brown & Light Grey
  const panelSurface = isDarkBg
    ? 'bg-[#25211d]/95 text-[#e6e8e6] border-[#d2d5d3]/16'
    : 'bg-[#f1f3f1]/95 text-[#4a3424] border-[#6f4e37]/18';

  const mutedText = isDarkBg ? 'text-[#b8bdb9]' : 'text-[#6f5847]';
  const subtleBtn = isDarkBg
    ? 'bg-[#d2d5d3]/10 hover:bg-[#d2d5d3]/16 text-[#e6e8e6] border-[#d2d5d3]/16'
    : 'bg-[#d2d5d3]/45 hover:bg-[#d2d5d3]/75 text-[#4a3424] border-[#6f4e37]/20';
  const activeBtn = isDarkBg
    ? 'bg-[#4f7942] text-[#f0f2ef] border-[#4f7942]'
    : 'bg-[#4f7942] text-[#f2f4f1] border-[#4f7942]';

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* 100% Full-Viewport Unobstructed 3D Canvas */}
      <ConicScene
        thicknessMm={thicknessMm}
        kerfMm={kerfMm}
        finish={finish}
        explode={explode}
        dimensionCategory={dimensionCategory}
        dimensionsVisible={dimensionsVisible}
        dimensionDetailLevel={dimensionDetailLevel}
        focusedPiece={focusedPiece}
        showGhostCone={showGhostCone}
        showGrid={showGrid}
        lightingPreset={lightingPreset}
        keyAzimuthDeg={keyAzimuthDeg}
        keyIntensity={keyIntensity}
        shadowsEnabled={shadowsEnabled}
        autoRotate={autoRotate}
        interactionMode={interactionMode}
        modelOffset={modelOffset}
        cameraPresetRequest={cameraPresetRequest}
        onSelectPiece={handleSelectPieceFrom3D}
        onModelOffsetChange={setModelOffset}
        onContextLost={setContextLost}
      />

      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#e9e6e0] text-[#1c1b18]">
          <div className="text-center p-6 border border-[#1c1b18]/15 rounded-xl bg-[#faf8f4]">
            <p className="font-display font-bold text-base">WebGL context interrupted</p>
            <p className="text-xs text-[#5a554c] mt-1">Restoring the 3D view automatically.</p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Title & Spec Summary */}
      <header className="no-print pointer-events-none fixed top-4 left-5 z-20 flex flex-col gap-0.5 max-w-[55vw]">
        <h1
          className={`font-display text-lg sm:text-xl font-bold tracking-tight leading-none ${
            isDarkBg ? 'text-[#e8eae8]' : 'text-[#4a3424]'
          }`}
        >
          Conic Sections
        </h1>
        <p className={`font-mono text-[11px] tabular-nums leading-snug ${mutedText}`}>
          Ø100 × 100 cm · Board {thicknessMm.toFixed(1)} mm · Slot {(thicknessMm + kerfMm).toFixed(1)} mm
        </p>
      </header>

      {/* Minimal Top-Right Action Bar */}
      <div className="no-print fixed top-4 right-5 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSheetModal({ open: true, tab: 'blueprint' })}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${panelSurface} ${
            isDarkBg ? 'hover:bg-[#2a2c31]' : 'hover:bg-[#ffffff]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Blueprint
        </button>
        <button
          type="button"
          onClick={() => setSheetModal({ open: true, tab: 'cutlist' })}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${panelSurface} ${
            isDarkBg ? 'hover:bg-[#2a2c31]' : 'hover:bg-[#ffffff]'
          }`}
        >
          <Table2 className="w-3.5 h-3.5" />
          Cut List
        </button>
        <button
          type="button"
          onClick={() => {
            setFocusedPiece('all');
            setExplode(0);
            setModelOffset([0, 0, 0]);
            setInteractionMode('orbit');
            triggerCamera('hero');
          }}
          title="Reset camera, position, and assembly"
          className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm ${panelSurface} ${
            isDarkBg ? 'hover:bg-[#2a2c31]' : 'hover:bg-[#ffffff]'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bottom-Center Dock Container (flexbox centered — zero transform offset bugs!) */}
      <div className="no-print fixed bottom-3 inset-x-0 z-20 flex flex-col items-center pointer-events-none px-3">
        {/* Selected Piece Compact Readout (appears neatly centered right above quick bar when a piece is clicked) */}
        {selectedSpec && dockOpen && (
          <div
            className={`pointer-events-auto mb-1.5 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 px-3 py-1 rounded-lg border text-[11px] shadow-sm max-w-[min(940px,100%)] ${panelSurface}`}
          >
            <span className="inline-flex items-center gap-1.5 font-display font-bold">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0 border border-black/20"
                style={{ backgroundColor: selectedSpec.swatch }}
              />
              {selectedSpec.name}
            </span>
            <span className={`font-mono tabular-nums ${mutedText}`}>
              {selectedSpec.boundingBoxCm[0].toFixed(1)} × {selectedSpec.boundingBoxCm[1].toFixed(1)} cm
              {selectedSpec.slotLengthCm > 0 ? ` · Slot ${selectedSpec.slotLengthCm.toFixed(1)} cm` : ''}
              {selectedSpec.areaCm2 > 0 ? ` · ${selectedSpec.areaCm2.toFixed(0)} cm²` : ''}
            </span>
            <button
              type="button"
              onClick={() => setSheetModal({ open: true, tab: 'cutlist' })}
              className="underline underline-offset-2 font-semibold cursor-pointer whitespace-nowrap"
            >
              Specs
            </button>
            <button
              type="button"
              onClick={() => setFocusedPiece('all')}
              className={`font-medium cursor-pointer whitespace-nowrap ${mutedText}`}
            >
              Show All
            </button>
          </div>
        )}

        {/* Always-Visible Centered Quick Toggle Bar (Hide/Show Panel, Hide/Show Dims, Hide/Show Complex, Move Model) */}
        <div
          className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-2 py-1.5 border shadow-md transition-all ${
            dockOpen ? 'rounded-t-xl border-b-0' : 'rounded-xl'
          } ${panelSurface}`}
        >
          {/* Hide / Unhide All Dimensions */}
          <button
            type="button"
            onClick={() => setDimensionsVisible((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              dimensionsVisible ? subtleBtn : activeBtn
            }`}
          >
            {dimensionsVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {dimensionsVisible ? 'Hide Dimensions' : 'Show Dimensions'}
          </button>

          {/* Hide / Unhide Complex Dimensions (Basic vs Complex) */}
          <button
            type="button"
            onClick={() => {
              if (!dimensionsVisible) {
                setDimensionsVisible(true);
                setDimensionDetailLevel('complex');
              } else {
                setDimensionDetailLevel((lvl) => (lvl === 'complex' ? 'basic' : 'complex'));
              }
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              dimensionsVisible && dimensionDetailLevel === 'basic' ? activeBtn : subtleBtn
            }`}
          >
            <Ruler className="w-3.5 h-3.5" />
            {dimensionDetailLevel === 'complex' ? 'Hide Complex' : 'Show Complex'}
          </button>

          {/* Orbit / Move 3D Model Toggle */}
          <button
            type="button"
            onClick={() => {
              setInteractionMode((m) => {
                const next = m === 'orbit' ? 'move' : 'orbit';
                if (next === 'move') setAutoRotate(false);
                return next;
              });
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              interactionMode === 'move' ? activeBtn : subtleBtn
            }`}
          >
            {interactionMode === 'move' ? <RotateCw className="w-3.5 h-3.5" /> : <Move className="w-3.5 h-3.5" />}
            {interactionMode === 'move' ? 'Done Moving' : 'Move Model'}
          </button>

          {/* Hide / Unhide Control Panel */}
          <button
            type="button"
            onClick={() => setDockOpen((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !dockOpen ? activeBtn : subtleBtn
            }`}
          >
            {dockOpen ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Hide Controls
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Show Controls
              </>
            )}
          </button>
        </div>

        {/* Main Expanded Bottom-Center Control Panel */}
        {dockOpen && (
          <div
            className={`pointer-events-auto w-[min(980px,100%)] rounded-xl border shadow-xl overflow-hidden ${panelSurface}`}
          >
            {/* Dock Tabs */}
            <div
              className={`flex items-center justify-between gap-2 px-3 py-1.5 border-b ${
                isDarkBg ? 'border-white/10' : 'border-[#1c1b18]/10'
              }`}
            >
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'model', label: 'Model', icon: Sliders },
                    { id: 'dimensions', label: 'Dimensions', icon: Ruler },
                    { id: 'move', label: 'Position', icon: Move },
                    { id: 'lighting', label: 'Lighting', icon: Sun },
                    { id: 'camera', label: 'Camera', icon: Camera },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === id ? activeBtn : `border-transparent ${mutedText} hover:opacity-100`
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <span className={`hidden sm:inline text-[11px] whitespace-nowrap shrink-0 ${mutedText}`}>
                {interactionMode === 'move'
                  ? 'Drag to slide model · Shift+Drag for height · Scroll to zoom'
                  : 'Drag to orbit · Right-drag to pan · Scroll to zoom'}
              </span>
            </div>

            {/* Tab Controls Content */}
            <div className="px-4 py-3">
              {activeTab === 'model' && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  {/* Exploded View */}
                  <label className="flex flex-col gap-1 min-w-[150px] flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold flex items-center gap-1">
                        <Layers className="w-3 h-3" />
                        Exploded View
                      </span>
                      <span className="font-mono tabular-nums">{Math.round(explode * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={explode}
                      onChange={(e) => setExplode(parseFloat(e.target.value))}
                      className="studio-slider w-full"
                    />
                  </label>

                  {/* Board Thickness */}
                  <label className="flex flex-col gap-1 min-w-[170px] flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold">Board Thickness</span>
                      <span className="font-mono tabular-nums">
                        {thicknessMm.toFixed(1)} mm ({(thicknessMm / 10).toFixed(2)} cm)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={3}
                      max={25}
                      step={0.5}
                      value={thicknessMm}
                      onChange={(e) => setThicknessMm(parseFloat(e.target.value))}
                      className="studio-slider w-full"
                    />
                  </label>

                  {/* Color Combination (strictly Fern Green, Coffee Brown & Light Grey) */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[11px] font-semibold mr-0.5 ${mutedText}`}>Palette:</span>
                    {FINISH_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFinish(opt.id)}
                        className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          finish === opt.id ? activeBtn : subtleBtn
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* Quick Geometry Toggles */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setKerfEnabled((v) => !v)}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        kerfEnabled ? activeBtn : subtleBtn
                      }`}
                    >
                      +0.5 mm Kerf
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGhostCone((v) => !v)}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        showGhostCone ? activeBtn : subtleBtn
                      }`}
                    >
                      Cone Envelope
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGrid((v) => !v)}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        showGrid ? activeBtn : subtleBtn
                      }`}
                    >
                      10 cm Grid
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'dimensions' && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[11px] font-semibold mr-1 ${mutedText}`}>Lines:</span>
                    {DIM_CATS.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setDimensionsVisible(true);
                          setDimensionCategory(cat.id);
                        }}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          dimensionsVisible && dimensionCategory === cat.id ? activeBtn : subtleBtn
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                    <span className={`mx-1 text-[11px] ${mutedText}`}>·</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDimensionsVisible(true);
                        setDimensionDetailLevel('basic');
                      }}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        dimensionsVisible && dimensionDetailLevel === 'basic' ? activeBtn : subtleBtn
                      }`}
                    >
                      Basic Only
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDimensionsVisible(true);
                        setDimensionDetailLevel('complex');
                      }}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        dimensionsVisible && dimensionDetailLevel === 'complex' ? activeBtn : subtleBtn
                      }`}
                    >
                      Show Complex
                    </button>
                    <button
                      type="button"
                      onClick={() => setDimensionsVisible((v) => !v)}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        !dimensionsVisible ? activeBtn : subtleBtn
                      }`}
                    >
                      {dimensionsVisible ? 'Hide All' : 'Unhide All'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`text-[11px] font-semibold mr-1 ${mutedText}`}>Focus:</span>
                    {pieceList.map((piece) => (
                      <button
                        key={piece.id}
                        type="button"
                        onClick={() => {
                          setFocusedPiece(piece.id);
                          if (piece.id !== 'all' && !dimensionsVisible) {
                            setDimensionsVisible(true);
                          }
                        }}
                        className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          focusedPiece === piece.id ? activeBtn : subtleBtn
                        }`}
                      >
                        {piece.color && (
                          <span
                            className="w-2 h-2 rounded-xs shrink-0 border border-black/20"
                            style={{ backgroundColor: piece.color }}
                          />
                        )}
                        {piece.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'move' && (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInteractionMode('orbit')}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        interactionMode === 'orbit' ? activeBtn : subtleBtn
                      }`}
                    >
                      Orbit Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInteractionMode('move');
                        setAutoRotate(false);
                      }}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        interactionMode === 'move' ? activeBtn : subtleBtn
                      }`}
                    >
                      Drag Model
                    </button>
                  </div>

                  <label className="flex flex-col gap-1 min-w-[130px] flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold">Move X</span>
                      <span className="font-mono tabular-nums">{modelOffset[0].toFixed(1)} cm</span>
                    </div>
                    <input
                      type="range"
                      min={-150}
                      max={150}
                      step={1}
                      value={modelOffset[0]}
                      onChange={(e) =>
                        setModelOffset([parseFloat(e.target.value), modelOffset[1], modelOffset[2]])
                      }
                      className="studio-slider w-full"
                    />
                  </label>

                  <label className="flex flex-col gap-1 min-w-[130px] flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold">Move Z</span>
                      <span className="font-mono tabular-nums">{modelOffset[2].toFixed(1)} cm</span>
                    </div>
                    <input
                      type="range"
                      min={-150}
                      max={150}
                      step={1}
                      value={modelOffset[2]}
                      onChange={(e) =>
                        setModelOffset([modelOffset[0], modelOffset[1], parseFloat(e.target.value)])
                      }
                      className="studio-slider w-full"
                    />
                  </label>

                  <label className="flex flex-col gap-1 min-w-[130px] flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold">Lift Y</span>
                      <span className="font-mono tabular-nums">{modelOffset[1].toFixed(1)} cm</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={120}
                      step={1}
                      value={modelOffset[1]}
                      onChange={(e) =>
                        setModelOffset([modelOffset[0], parseFloat(e.target.value), modelOffset[2]])
                      }
                      className="studio-slider w-full"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setModelOffset([0, 0, 0])}
                    disabled={!modelMoved}
                    className={`px-3 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                      modelMoved ? `${subtleBtn} cursor-pointer` : `${subtleBtn} opacity-45 cursor-not-allowed`
                    }`}
                  >
                    Center
                  </button>
                </div>
              )}

              {activeTab === 'lighting' && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <div className="flex items-center gap-1">
                    {LIGHTING_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLightingPreset(opt.id)}
                        className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          lightingPreset === opt.id ? activeBtn : subtleBtn
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <label className="flex flex-col gap-1 min-w-[160px] flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold">Key Light Angle</span>
                      <span className="font-mono tabular-nums">{keyAzimuthDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      step={1}
                      value={keyAzimuthDeg}
                      onChange={(e) => setKeyAzimuthDeg(parseInt(e.target.value, 10))}
                      className="studio-slider w-full"
                    />
                  </label>

                  <label className="flex flex-col gap-1 min-w-[150px] flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold">Intensity</span>
                      <span className="font-mono tabular-nums">{keyIntensity.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={3.5}
                      step={0.1}
                      value={keyIntensity}
                      onChange={(e) => setKeyIntensity(parseFloat(e.target.value))}
                      className="studio-slider w-full"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setShadowsEnabled((v) => !v)}
                    className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      shadowsEnabled ? activeBtn : subtleBtn
                    }`}
                  >
                    Shadows {shadowsEnabled ? 'On' : 'Off'}
                  </button>
                </div>
              )}

              {activeTab === 'camera' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CAMERA_OPTIONS.map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => triggerCamera(cam.id)}
                        className={`px-3 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${subtleBtn}`}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setAutoRotate((v) => !v)}
                    className={`px-3 py-1.5 text-[11px] font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      autoRotate ? activeBtn : subtleBtn
                    }`}
                  >
                    Auto-Orbit {autoRotate ? 'On' : 'Off'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2D Blueprint & Full Fabrication Cut Sheet Modal */}
      <BlueprintSheetModal
        open={sheetModal.open}
        initialTab={sheetModal.tab}
        thicknessMm={thicknessMm}
        kerfMm={kerfMm}
        finish={finish}
        onClose={() => setSheetModal((s) => ({ ...s, open: false }))}
        onTabChange={(tab) => setSheetModal((s) => ({ ...s, tab }))}
      />
    </div>
  );
}
