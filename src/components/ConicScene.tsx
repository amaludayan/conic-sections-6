import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  applyCorrugatedEdgeUVs,
  CIRCLE_RADIUS,
  CIRCLE_Y,
  CONE_HEIGHT,
  CONE_RADIUS,
  createBaseShape,
  createCircleShape,
  createEllipseShape,
  createHyperbolaShape,
  createParabolaShape,
  createTriangleShape,
  DimensionCategory,
  ELLIPSE_ANGLE_RAD,
  ELLIPSE_CENTER_X,
  ELLIPSE_CENTER_Y,
  ELLIPSE_SEMI_MAJOR,
  ELLIPSE_SEMI_MINOR,
  HALF_APEX_RAD,
  HYPERBOLA_BASE_HALF,
  HYPERBOLA_HEIGHT,
  HYPERBOLA_X,
  MaterialFinish,
  PARABOLA_AXIS_LEN,
  PARABOLA_BASE_HALF,
  PARABOLA_BOT_X,
  PieceId,
} from '../conicMath';
import { buildDimensionSystem, DimensionDetailLevel, DimensionSystem } from '../dimensions3d';
import { createMaterialBundle, MaterialBundle } from '../textures';

export type LightingPreset = 'studio' | 'workshop' | 'gallery' | 'soft';
export type CameraPreset = 'hero' | 'front' | 'top' | 'right' | 'left' | 'joint';
export type InteractionMode = 'orbit' | 'move';

export interface ConicSceneProps {
  thicknessMm: number;
  kerfMm: number;
  finish: MaterialFinish;
  explode: number; // 0..1
  dimensionCategory: DimensionCategory;
  dimensionsVisible: boolean;
  dimensionDetailLevel: DimensionDetailLevel;
  focusedPiece: PieceId | 'all';
  showGhostCone: boolean;
  showGrid: boolean;
  lightingPreset: LightingPreset;
  keyAzimuthDeg: number;
  keyIntensity: number;
  shadowsEnabled: boolean;
  autoRotate: boolean;
  interactionMode: InteractionMode;
  modelOffset: [number, number, number];
  cameraPresetRequest: { preset: CameraPreset; seq: number } | null;
  onSelectPiece: (piece: PieceId) => void;
  onModelOffsetChange: (offset: [number, number, number]) => void;
  onContextLost?: (lost: boolean) => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  hero: { pos: [118, 92, 168], target: [2, 42, 0] },
  front: { pos: [0, 52, 215], target: [0, 44, 0] },
  top: { pos: [0, 218, 28], target: [0, 12, 0] },
  right: { pos: [215, 58, 12], target: [6, 40, 0] },
  left: { pos: [-205, 58, 22], target: [0, 40, 0] },
  joint: { pos: [54, 62, 42], target: [16, 48, 0] },
};

const LIGHTING_PRESETS: Record<
  LightingPreset,
  {
    bg: string;
    fogColor: string;
    fogNear: number;
    fogFar: number;
    keyColor: string;
    keyMult: number;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    rimColor: string;
    rimIntensity: number;
    exposure: number;
  }
> = {
  studio: {
    bg: '#e6e8e6',
    fogColor: '#e6e8e6',
    fogNear: 380,
    fogFar: 900,
    keyColor: '#f7f8f6',
    keyMult: 1.0,
    hemiSky: '#e4e8e5',
    hemiGround: '#8b7a6c',
    hemiIntensity: 1.15,
    rimColor: '#cfd5cf',
    rimIntensity: 0.72,
    exposure: 1.05,
  },
  workshop: {
    bg: '#d9dbd8',
    fogColor: '#d9dbd8',
    fogNear: 340,
    fogFar: 820,
    keyColor: '#f2f0ec',
    keyMult: 1.15,
    hemiSky: '#e2e4e1',
    hemiGround: '#6f5a4a',
    hemiIntensity: 0.95,
    rimColor: '#c6cbc5',
    rimIntensity: 0.58,
    exposure: 1.03,
  },
  gallery: {
    bg: '#27231f',
    fogColor: '#27231f',
    fogNear: 360,
    fogFar: 850,
    keyColor: '#f2f1ee',
    keyMult: 1.25,
    hemiSky: '#7d8a7b',
    hemiGround: '#32261d',
    hemiIntensity: 0.65,
    rimColor: '#8ea189',
    rimIntensity: 1.2,
    exposure: 1.12,
  },
  soft: {
    bg: '#eceeec',
    fogColor: '#eceeec',
    fogNear: 420,
    fogFar: 960,
    keyColor: '#f8f9f8',
    keyMult: 0.88,
    hemiSky: '#eef0ee',
    hemiGround: '#b8bab8',
    hemiIntensity: 1.4,
    rimColor: '#d4d8d5',
    rimIntensity: 0.55,
    exposure: 1.04,
  },
};

const EXPLODE_VECTORS: Record<PieceId, THREE.Vector3> = {
  base: new THREE.Vector3(0, -28, 0),
  triangle: new THREE.Vector3(0, 38, 0),
  circle: new THREE.Vector3(44, 0, 0),
  ellipse: new THREE.Vector3(Math.cos(ELLIPSE_ANGLE_RAD) * 52, Math.sin(ELLIPSE_ANGLE_RAD) * 52, 0),
  parabola: new THREE.Vector3(Math.sin(HALF_APEX_RAD) * 56, Math.cos(HALF_APEX_RAD) * 56, 0),
  hyperbola: new THREE.Vector3(0, 44, 0),
};

// Pre-allocated GC-free math helpers
const _targetCamPos = new THREE.Vector3();
const _targetControls = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _dragHit = new THREE.Vector3();
const _dragStartOffset = new THREE.Vector3();
const _dragStartHit = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(22, 18, 12, 0.42)');
  grad.addColorStop(0.55, 'rgba(22, 18, 12, 0.16)');
  grad.addColorStop(1, 'rgba(22, 18, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default function ConicScene(props: ConicSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  // Imperative handles kept across React re-renders so canvas never tears down
  const engineRef = useRef<{
    rebuildGeometry: (thicknessMm: number, kerfMm: number) => void;
    rebuildMaterials: (finish: MaterialFinish) => void;
    rebuildDimensions: (thicknessMm: number, kerfMm: number) => void;
    applySceneProps: () => void;
    triggerCameraPreset: (preset: CameraPreset) => void;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const handleLost = (e: Event) => {
      e.preventDefault();
      propsRef.current.onContextLost?.(true);
    };
    const handleRestored = () => {
      propsRef.current.onContextLost?.(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e6e8e6');
    scene.fog = new THREE.Fog('#e6e8e6', 380, 900);

    // Zero-dependency procedural Studio Environment Map (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.5,
      1400
    );
    camera.position.set(...CAMERA_PRESETS.hero.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 20;
    controls.maxDistance = 480;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.autoRotateSpeed = 0.85;
    controls.update();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight('#e4e8e5', '#8b7a6c', 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#f7f8f6', 2.1);
    keyLight.position.set(110, 175, 130);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 20;
    keyLight.shadow.camera.far = 520;
    keyLight.shadow.camera.left = -95;
    keyLight.shadow.camera.right = 95;
    keyLight.shadow.camera.top = 125;
    keyLight.shadow.camera.bottom = -85;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.025;
    keyLight.shadow.radius = 2.5;
    scene.add(keyLight);
    scene.add(keyLight.target);

    const rimLight = new THREE.DirectionalLight('#cfd5cf', 0.72);
    rimLight.position.set(-130, 110, -140);
    scene.add(rimLight);

    // Subtle soft fill bounce from opposite front side
    const fillLight = new THREE.DirectionalLight('#e8ebe8', 0.45);
    fillLight.position.set(-110, 65, 120);
    scene.add(fillLight);

    // Studio floor & drafting mat
    const floorGeo = new THREE.CircleGeometry(650, 72);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#e6e8e6',
      roughness: 0.92,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    floorMesh.position.y = -0.82;
    scene.add(floorMesh);

    // Unified draggable workspace root (keeps model, shadow, ghost cone, and dimensions together!)
    const workspaceRoot = new THREE.Group();
    workspaceRoot.name = 'workspace_root';
    workspaceRoot.position.set(...propsRef.current.modelOffset);
    scene.add(workspaceRoot);

    const contactTex = makeContactShadowTexture();
    const contactGeo = new THREE.PlaneGeometry(148, 148);
    contactGeo.rotateX(-Math.PI / 2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    });
    const contactMesh = new THREE.Mesh(contactGeo, contactMat);
    contactMesh.position.y = -0.8;
    workspaceRoot.add(contactMesh);

    // Ghost Cone Envelope (proves mathematically that every conic board touches the exact Ø100×100 cm cone!)
    const ghostGroup = new THREE.Group();
    const ghostConeGeo = new THREE.ConeGeometry(CONE_RADIUS, CONE_HEIGHT, 96, 1, true);
    ghostConeGeo.translate(0, CONE_HEIGHT / 2, 0);
    const ghostConeMat = new THREE.MeshPhysicalMaterial({
      color: '#4f7942',
      transparent: true,
      opacity: 0.14,
      roughness: 0.25,
      metalness: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ghostConeMesh = new THREE.Mesh(ghostConeGeo, ghostConeMat);
    ghostConeMesh.renderOrder = 10;
    ghostGroup.add(ghostConeMesh);

    // Crisp rim rings & meridian wireframe lines on the ghost cone
    const ringMat = new THREE.LineBasicMaterial({ color: '#6f4e37', transparent: true, opacity: 0.35 });
    const meridianPts: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      meridianPts.push(new THREE.Vector3(Math.cos(a) * CONE_RADIUS, 0, Math.sin(a) * CONE_RADIUS));
      meridianPts.push(new THREE.Vector3(0, CONE_HEIGHT, 0));
    }
    const meridianGeo = new THREE.BufferGeometry().setFromPoints(meridianPts);
    ghostGroup.add(new THREE.LineSegments(meridianGeo, ringMat));
    workspaceRoot.add(ghostGroup);

    // Root group for the 6 interlocking cardboard pieces
    const modelGroup = new THREE.Group();
    modelGroup.name = 'conic_model';
    workspaceRoot.add(modelGroup);

    const pieceGroups: Record<PieceId, THREE.Group> = {
      base: new THREE.Group(),
      triangle: new THREE.Group(),
      circle: new THREE.Group(),
      ellipse: new THREE.Group(),
      parabola: new THREE.Group(),
      hyperbola: new THREE.Group(),
    };
    const basePositions: Record<PieceId, THREE.Vector3> = {
      base: new THREE.Vector3(0, 0, 0),
      triangle: new THREE.Vector3(0, 0, 0),
      circle: new THREE.Vector3(0, CIRCLE_Y, 0),
      ellipse: new THREE.Vector3(ELLIPSE_CENTER_X, ELLIPSE_CENTER_Y, 0),
      parabola: new THREE.Vector3(PARABOLA_BOT_X, 0, 0),
      hyperbola: new THREE.Vector3(HYPERBOLA_X, 0, 0),
    };
    const pieceMeshes: Partial<Record<PieceId, THREE.Mesh>> = {};
    const pieceGeos: THREE.BufferGeometry[] = [];
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    (Object.keys(pieceGroups) as PieceId[]).forEach((id) => {
      pieceGroups[id].name = `piece_${id}`;
      pieceGroups[id].position.copy(basePositions[id]);
      modelGroup.add(pieceGroups[id]);
    });

    // Subtle crisp dark edge outline per piece when focused/hovered
    let outlineGeos: THREE.BufferGeometry[] = [];
    const outlineMat = new THREE.LineBasicMaterial({ color: '#4a3424', transparent: true, opacity: 0.25 });
    const pieceOutlines: Partial<Record<PieceId, THREE.LineSegments>> = {};

    let materialsBundle: MaterialBundle = createMaterialBundle(propsRef.current.finish, maxAniso);
    let dimSystem: DimensionSystem | null = null;

    function updateFloorAppearance() {
      const p = propsRef.current;
      const preset = LIGHTING_PRESETS[p.lightingPreset];
      if (p.showGrid) {
        floorMat.map = materialsBundle.floorMap;
        floorMat.bumpMap = materialsBundle.floorBump;
        floorMat.bumpScale = 0.08;
        floorMat.color.set(p.lightingPreset === 'gallery' ? '#4a4642' : '#eceeec');
      } else {
        floorMat.map = null;
        floorMat.bumpMap = null;
        floorMat.color.set(preset.bg);
      }
      floorMat.needsUpdate = true;
    }

    function clearPieceMeshes() {
      (Object.keys(pieceGroups) as PieceId[]).forEach((id) => {
        const m = pieceMeshes[id];
        if (m) {
          pieceGroups[id].remove(m);
          delete pieceMeshes[id];
        }
        const o = pieceOutlines[id];
        if (o) {
          pieceGroups[id].remove(o);
          delete pieceOutlines[id];
        }
      });
      pieceGeos.forEach((g) => g.dispose());
      pieceGeos.length = 0;
      outlineGeos.forEach((g) => g.dispose());
      outlineGeos = [];
    }

    function buildMesh(
      id: PieceId,
      shape: THREE.Shape,
      thicknessCm: number,
      minX: number,
      maxX: number,
      minY: number,
      maxY: number,
      curveSegments = 36
    ): THREE.Mesh {
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thicknessCm,
        bevelEnabled: false,
        curveSegments,
      });
      // Center depth symmetrically around z = 0
      geo.translate(0, 0, -thicknessCm / 2);
      applyCorrugatedEdgeUVs(geo, thicknessCm, minX, maxX, minY, maxY, 1.45);
      geo.computeVertexNormals();
      pieceGeos.push(geo);

      const pair = materialsBundle.pieces[id];
      const mesh = new THREE.Mesh(geo, [pair.face, pair.edge]);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = true;
      mesh.userData = { pieceId: id };
      mesh.layers.enable(1);

      const eGeo = new THREE.EdgesGeometry(geo, 38);
      outlineGeos.push(eGeo);
      const edges = new THREE.LineSegments(eGeo, outlineMat);
      pieceOutlines[id] = edges;
      pieceGroups[id].add(edges);

      return mesh;
    }

    function rebuildGeometry(thicknessMm: number, kerfMm: number) {
      clearPieceMeshes();
      const tCm = thicknessMm / 10;
      const slotW = (thicknessMm + kerfMm) / 10;

      // Ground floor & contact shadow directly below Base Disc bottom (-tCm)
      floorMesh.position.y = -tCm - 0.02;
      contactMesh.position.y = -tCm + 0.01;

      // 1. Base Disc: lies flat in XZ plane, top surface strictly at y = 0.00!
      const baseMesh = buildMesh('base', createBaseShape(), tCm, -CONE_RADIUS, CONE_RADIUS, -CONE_RADIUS, CONE_RADIUS, 96);
      baseMesh.rotation.x = -Math.PI / 2;
      baseMesh.position.y = -tCm / 2;
      if (pieceOutlines.base) {
        pieceOutlines.base.rotation.x = -Math.PI / 2;
        pieceOutlines.base.position.y = -tCm / 2;
      }
      pieceMeshes.base = baseMesh;
      pieceGroups.base.add(baseMesh);

      // 2. Central Triangle: vertical in XY plane, base at y = 0
      const triMesh = buildMesh('triangle', createTriangleShape(slotW), tCm, -CONE_RADIUS, CONE_RADIUS, 0, CONE_HEIGHT, 16);
      pieceMeshes.triangle = triMesh;
      pieceGroups.triangle.add(triMesh);

      // 3. Circle: horizontal at y = 72 cm
      const cirMesh = buildMesh(
        'circle',
        createCircleShape(slotW),
        tCm,
        -CIRCLE_RADIUS,
        CIRCLE_RADIUS,
        -CIRCLE_RADIUS,
        CIRCLE_RADIUS,
        48
      );
      cirMesh.rotation.x = -Math.PI / 2;
      if (pieceOutlines.circle) pieceOutlines.circle.rotation.x = -Math.PI / 2;
      pieceMeshes.circle = cirMesh;
      pieceGroups.circle.add(cirMesh);

      // 4. Ellipse: rotated R_z(θ_E) * R_x(-π/2) centered at (-10, 38, 0)
      const ellMesh = buildMesh(
        'ellipse',
        createEllipseShape(slotW),
        tCm,
        -ELLIPSE_SEMI_MAJOR,
        ELLIPSE_SEMI_MAJOR,
        -ELLIPSE_SEMI_MINOR,
        ELLIPSE_SEMI_MINOR,
        48
      );
      const ellMat = new THREE.Matrix4()
        .makeRotationZ(ELLIPSE_ANGLE_RAD)
        .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
      ellMesh.quaternion.setFromRotationMatrix(ellMat);
      if (pieceOutlines.ellipse) pieceOutlines.ellipse.quaternion.copy(ellMesh.quaternion);
      pieceMeshes.ellipse = ellMesh;
      pieceGroups.ellipse.add(ellMesh);

      // 5. Parabola: tilted parallel to left slant edge (R_z(-HALF_APEX_RAD) * R_y(π/2))
      const parMesh = buildMesh(
        'parabola',
        createParabolaShape(slotW),
        tCm,
        -PARABOLA_BASE_HALF,
        PARABOLA_BASE_HALF,
        0,
        PARABOLA_AXIS_LEN,
        48
      );
      const parMat = new THREE.Matrix4()
        .makeRotationZ(-HALF_APEX_RAD)
        .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
      parMesh.quaternion.setFromRotationMatrix(parMat);
      if (pieceOutlines.parabola) pieceOutlines.parabola.quaternion.copy(parMesh.quaternion);
      pieceMeshes.parabola = parMesh;
      pieceGroups.parabola.add(parMesh);

      // 6. Hyperbola: vertical at x = +35 cm (R_y(π/2))
      const hypMesh = buildMesh(
        'hyperbola',
        createHyperbolaShape(slotW),
        tCm,
        -HYPERBOLA_BASE_HALF,
        HYPERBOLA_BASE_HALF,
        0,
        HYPERBOLA_HEIGHT,
        48
      );
      hypMesh.rotation.y = Math.PI / 2;
      if (pieceOutlines.hyperbola) pieceOutlines.hyperbola.rotation.y = Math.PI / 2;
      pieceMeshes.hyperbola = hypMesh;
      pieceGroups.hyperbola.add(hypMesh);

      applyPieceFocusMaterials();
      requestRender();
    }

    function applyPieceFocusMaterials() {
      const focused = propsRef.current.focusedPiece;
      (Object.keys(pieceMeshes) as PieceId[]).forEach((id) => {
        const pair = materialsBundle.pieces[id];
        const isDimmed = focused !== 'all' && focused !== id;
        pair.face.transparent = isDimmed;
        pair.face.opacity = isDimmed ? 0.24 : 1.0;
        pair.face.depthWrite = !isDimmed;
        pair.edge.transparent = isDimmed;
        pair.edge.opacity = isDimmed ? 0.22 : 1.0;
        pair.edge.depthWrite = !isDimmed;
      });
    }

    function rebuildMaterials(finish: MaterialFinish) {
      const old = materialsBundle;
      materialsBundle = createMaterialBundle(finish, maxAniso);
      (Object.keys(pieceMeshes) as PieceId[]).forEach((id) => {
        const m = pieceMeshes[id];
        if (m) {
          const pair = materialsBundle.pieces[id];
          m.material = [pair.face, pair.edge];
        }
      });
      old.dispose();
      updateFloorAppearance();
      applyPieceFocusMaterials();
      requestRender();
    }

    function rebuildDimensions(thicknessMm: number, kerfMm: number) {
      if (dimSystem) {
        workspaceRoot.remove(dimSystem.root);
        dimSystem.dispose();
      }
      dimSystem = buildDimensionSystem(thicknessMm, kerfMm);
      dimSystem.updateVisibility(
        propsRef.current.dimensionCategory,
        propsRef.current.focusedPiece,
        propsRef.current.dimensionsVisible,
        propsRef.current.dimensionDetailLevel
      );
      workspaceRoot.add(dimSystem.root);
      requestRender();
    }

    function applySceneProps() {
      const p = propsRef.current;
      const lp = LIGHTING_PRESETS[p.lightingPreset];
      (scene.background as THREE.Color).set(lp.bg);
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.set(lp.fogColor);
        scene.fog.near = lp.fogNear;
        scene.fog.far = lp.fogFar;
      }
      renderer.toneMappingExposure = lp.exposure;

      hemiLight.color.set(lp.hemiSky);
      hemiLight.groundColor.set(lp.hemiGround);
      hemiLight.intensity = lp.hemiIntensity;

      const azRad = (p.keyAzimuthDeg * Math.PI) / 180;
      const keyDist = 210;
      keyLight.position.set(
        workspaceRoot.position.x + Math.sin(azRad) * keyDist,
        175 + workspaceRoot.position.y,
        workspaceRoot.position.z + Math.cos(azRad) * keyDist
      );
      keyLight.target.position.copy(workspaceRoot.position);
      keyLight.target.updateMatrixWorld();
      keyLight.color.set(lp.keyColor);
      keyLight.intensity = p.keyIntensity * lp.keyMult;
      keyLight.castShadow = !isSoftwareGl && p.shadowsEnabled;

      rimLight.color.set(lp.rimColor);
      rimLight.intensity = lp.rimIntensity;

      ghostGroup.visible = p.showGhostCone;
      controls.autoRotate = !isSoftwareGl && p.autoRotate;
      controls.enableRotate = p.interactionMode === 'orbit';
      contactMesh.visible = p.lightingPreset !== 'gallery';
      outlineMat.color.set(p.lightingPreset === 'gallery' ? '#d2d5d3' : '#4a3424');
      outlineMat.opacity = p.lightingPreset === 'gallery' ? 0.2 : 0.24;

      // Sync external offset reset/slider updates
      workspaceRoot.position.set(...p.modelOffset);
      contactMesh.position.y = -(p.thicknessMm / 10) + 0.01 - workspaceRoot.position.y;

      updateFloorAppearance();
      applyPieceFocusMaterials();
      dimSystem?.updateVisibility(
        p.dimensionCategory,
        p.focusedPiece,
        p.dimensionsVisible,
        p.dimensionDetailLevel
      );
      requestRender();
    }

    // Smooth animation state (exploded damping + camera transitions)
    let currentExplode = propsRef.current.explode;
    let camTransitionActive = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function triggerCameraPreset(preset: CameraPreset) {
      const cfg = CAMERA_PRESETS[preset];
      _targetCamPos.set(
        cfg.pos[0] + workspaceRoot.position.x,
        cfg.pos[1] + workspaceRoot.position.y,
        cfg.pos[2] + workspaceRoot.position.z
      );
      _targetControls.set(
        cfg.target[0] + workspaceRoot.position.x,
        cfg.target[1] + workspaceRoot.position.y,
        cfg.target[2] + workspaceRoot.position.z
      );
      if (isSoftwareGl) {
        camera.position.copy(_targetCamPos);
        controls.target.copy(_targetControls);
        controls.update();
        camTransitionActive = false;
      } else {
        camTransitionActive = true;
      }
      requestRender();
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepAndRender() {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let needsMore = false;

      // Damped exploded view along real assembly slide axes
      const targetEx = propsRef.current.explode;
      if (Math.abs(currentExplode - targetEx) > 0.001) {
        currentExplode = isSoftwareGl
          ? targetEx
          : THREE.MathUtils.damp(currentExplode, targetEx, 9.0, dt);
        needsMore = needsMore || Math.abs(currentExplode - targetEx) > 0.001;
      } else {
        currentExplode = targetEx;
      }

      (Object.keys(pieceGroups) as PieceId[]).forEach((id) => {
        const bp = basePositions[id];
        const ev = EXPLODE_VECTORS[id];
        pieceGroups[id].position.set(
          bp.x + ev.x * currentExplode,
          bp.y + ev.y * currentExplode,
          bp.z + ev.z * currentExplode
        );
      });

      // Keep dimension arrows hidden only if model is heavily exploded? Actually show them cleanly!
      if (dimSystem) {
        dimSystem.root.position.set(0, 0, 0);
      }

      // Smooth damped camera preset glide
      if (camTransitionActive) {
        camera.position.lerp(_targetCamPos, 1 - Math.exp(-7.5 * dt));
        controls.target.lerp(_targetControls, 1 - Math.exp(-7.5 * dt));
        if (
          camera.position.distanceTo(_targetCamPos) < 0.35 &&
          controls.target.distanceTo(_targetControls) < 0.35
        ) {
          camera.position.copy(_targetCamPos);
          controls.target.copy(_targetControls);
          camTransitionActive = false;
        } else {
          needsMore = true;
        }
      }

      if (controls.autoRotate && !isSoftwareGl) {
        needsMore = true;
      }

      controls.update();
      renderer.render(scene, camera);
      return needsMore;
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const more = stepAndRender();
        const done = () => {
          renderBusy = false;
          if (renderDirty || more) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('start', () => {
      camTransitionActive = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    // Interactive Move Model dragging + Click selection (raycast on layer 1)
    let downX = 0;
    let downY = 0;
    let isDraggingModel = false;
    let dragStartY = 0;
    let shiftDragging = false;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      if (propsRef.current.interactionMode === 'move' && e.button === 0) {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_pointer, camera);
        _dragPlane.constant = -workspaceRoot.position.y;
        if (_raycaster.ray.intersectPlane(_dragPlane, _dragStartHit)) {
          isDraggingModel = true;
          shiftDragging = e.shiftKey;
          dragStartY = e.clientY;
          _dragStartOffset.copy(workspaceRoot.position);
          controls.enabled = false;
          renderer.domElement.setPointerCapture(e.pointerId);
        }
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingModel) return;
      if (e.shiftKey || shiftDragging) {
        const deltaY = (dragStartY - e.clientY) * 0.35;
        const ny = THREE.MathUtils.clamp(_dragStartOffset.y + deltaY, 0, 140);
        workspaceRoot.position.y = ny;
      } else {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_pointer, camera);
        if (_raycaster.ray.intersectPlane(_dragPlane, _dragHit)) {
          const nx = THREE.MathUtils.clamp(_dragStartOffset.x + (_dragHit.x - _dragStartHit.x), -220, 220);
          const nz = THREE.MathUtils.clamp(_dragStartOffset.z + (_dragHit.z - _dragStartHit.z), -220, 220);
          workspaceRoot.position.x = nx;
          workspaceRoot.position.z = nz;
        }
      }
      const azRad = (propsRef.current.keyAzimuthDeg * Math.PI) / 180;
      const keyDist = 210;
      keyLight.position.set(
        workspaceRoot.position.x + Math.sin(azRad) * keyDist,
        175 + workspaceRoot.position.y,
        workspaceRoot.position.z + Math.cos(azRad) * keyDist
      );
      keyLight.target.position.copy(workspaceRoot.position);
      keyLight.target.updateMatrixWorld();
      contactMesh.position.y = -(propsRef.current.thicknessMm / 10) + 0.01 - workspaceRoot.position.y;
      propsRef.current.onModelOffsetChange([
        Math.round(workspaceRoot.position.x * 10) / 10,
        Math.round(workspaceRoot.position.y * 10) / 10,
        Math.round(workspaceRoot.position.z * 10) / 10,
      ]);
      requestRender();
    };
    const onPointerUp = (e: PointerEvent) => {
      if (isDraggingModel) {
        isDraggingModel = false;
        shiftDragging = false;
        controls.enabled = true;
        try {
          renderer.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore if not captured
        }
      }
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.layers.set(1);
      _raycaster.setFromCamera(_pointer, camera);
      const targets = Object.values(pieceMeshes).filter(Boolean) as THREE.Mesh[];
      const hits = _raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const id = hits[0].object.userData.pieceId as PieceId;
        propsRef.current.onSelectPiece(id);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Build initial scene
    rebuildGeometry(propsRef.current.thicknessMm, propsRef.current.kerfMm);
    rebuildDimensions(propsRef.current.thicknessMm, propsRef.current.kerfMm);
    applySceneProps();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    engineRef.current = {
      rebuildGeometry,
      rebuildMaterials,
      rebuildDimensions,
      applySceneProps,
      triggerCameraPreset,
      requestRender,
    };

    // Handle container resize cleanly
    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
      controls.dispose();
      clearPieceMeshes();
      materialsBundle.dispose();
      dimSystem?.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      contactTex.dispose();
      contactGeo.dispose();
      contactMat.dispose();
      ghostConeGeo.dispose();
      ghostConeMat.dispose();
      meridianGeo.dispose();
      ringMat.dispose();
      outlineMat.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, []);

  // Reactive updates without rebuilding WebGLRenderer
  useEffect(() => {
    engineRef.current?.rebuildGeometry(props.thicknessMm, props.kerfMm);
    engineRef.current?.rebuildDimensions(props.thicknessMm, props.kerfMm);
  }, [props.thicknessMm, props.kerfMm]);

  useEffect(() => {
    engineRef.current?.rebuildMaterials(props.finish);
  }, [props.finish]);

  useEffect(() => {
    engineRef.current?.applySceneProps();
  }, [
    props.dimensionCategory,
    props.dimensionsVisible,
    props.dimensionDetailLevel,
    props.focusedPiece,
    props.showGhostCone,
    props.showGrid,
    props.lightingPreset,
    props.keyAzimuthDeg,
    props.keyIntensity,
    props.shadowsEnabled,
    props.autoRotate,
    props.interactionMode,
    props.modelOffset[0],
    props.modelOffset[1],
    props.modelOffset[2],
  ]);

  useEffect(() => {
    engineRef.current?.requestRender();
  }, [props.explode]);

  useEffect(() => {
    if (props.cameraPresetRequest) {
      engineRef.current?.triggerCameraPreset(props.cameraPresetRequest.preset);
    }
  }, [props.cameraPresetRequest]);

  return (
    <div
      ref={mountRef}
      className={`w-full h-full select-none ${
        props.interactionMode === 'move'
          ? 'cursor-move active:cursor-grabbing'
          : 'cursor-grab active:cursor-grabbing'
      }`}
    />
  );
}
