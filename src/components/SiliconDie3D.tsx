import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PROCESS_NODES, type PartialProductCell, type ProcessNodeId } from '../engine/vlsiEngine';

interface SiliconDie3DProps {
  partialProducts: PartialProductCell[];
  topologyName: string;
  processNode: ProcessNodeId;
  dieWidthUm: number;
  dieHeightUm: number;
  targetFreqMHz?: number;
  setupWnsNs?: number;
  selectedCellIndex: number | null;
  onSelectCell?: (index: number | null) => void;
  compact?: boolean;
}

interface HoverTooltipData {
  cellName: string;
  instanceLabel: string;
  gateCount: number;
  gateDetail: string;
  timingPressurePct: number;
  timingPressureLabel: 'Nominal' | 'Elevated' | 'Critical';
  delayPs: number;
  x: number;
  y: number;
}

type CameraPreset = 'iso' | 'top' | 'side';
type LayerFocus = 'all' | 'cells' | 'routing';

const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function getStandardCellTelemetry(
  cell: PartialProductCell,
  processNode: ProcessNodeId,
  targetFreqMHz: number,
  setupWnsNs: number
): Omit<HoverTooltipData, 'x' | 'y'> {
  const node = PROCESS_NODES[processNode];
  const prefix =
    processNode === 'sky130hd'
      ? 'sky130_fd_sc_hd__'
      : processNode === 'nangate45'
      ? 'Nangate45_'
      : 'ASAP7_';

  let cellName = `${prefix}fa_1`;
  let gateCount = 7;
  let gateDetail = 'AND2 + Full Adder';

  if (cell.mode === 'truncated') {
    cellName = `${prefix}conb_1 (tie_lo)`;
    gateCount = 0;
    gateDetail = 'Pruned constant-0 cell';
  } else if (cell.gateType.includes('OR2')) {
    cellName = `${prefix}or2_1`;
    gateCount = 2;
    gateDetail = 'OR2 + Approx Mux';
  } else if (cell.gateType.includes('Kulkarni')) {
    cellName = `${prefix}aoi21_1_apx`;
    gateCount = 4;
    gateDetail = 'Kulkarni 2x2 Compressor';
  } else if (cell.gateType.includes('Unbiased')) {
    cellName = `${prefix}o21a_1_rnd`;
    gateCount = 3;
    gateDetail = 'DRUM Unbiased Rounding';
  } else if (cell.gateType.includes('3:2 CSA')) {
    cellName = `${prefix}csa32_x2`;
    gateCount = 6;
    gateDetail = 'AND2 + 3:2 Carry-Save';
  } else if (cell.gateType.includes('HA')) {
    cellName = `${prefix}ha_1`;
    gateCount = 4;
    gateDetail = 'AND2 + Half Adder';
  }

  const scaledDelayPs = Math.round(cell.delayContributionPs * node.delayScale);
  const weightFactor = 0.45 + (cell.weight / 14) * 0.55;
  const freqFactor = targetFreqMHz / 500;
  const slackPenalty = setupWnsNs < 0 ? Math.min(28, Math.abs(setupWnsNs) * 18) : 0;
  const rawPressure =
    cell.mode === 'truncated'
      ? 0
      : Math.min(99, Math.round(scaledDelayPs * 1.15 * weightFactor * freqFactor + slackPenalty));

  const timingPressureLabel: HoverTooltipData['timingPressureLabel'] =
    rawPressure >= 75 ? 'Critical' : rawPressure >= 45 ? 'Elevated' : 'Nominal';

  return {
    cellName,
    instanceLabel: `U_PP_${cell.row}_${cell.col} (2^${cell.weight})`,
    gateCount,
    gateDetail,
    timingPressurePct: rawPressure,
    timingPressureLabel,
    delayPs: scaledDelayPs,
  };
}

function createProceduralWaferTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d1522';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle standard-cell row striations
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 16) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
    }

    // Fine reticle fiducials
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 488, 488);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function SiliconDie3D({
  partialProducts,
  topologyName,
  processNode,
  dieWidthUm,
  dieHeightUm,
  targetFreqMHz = 400,
  setupWnsNs = 0.25,
  selectedCellIndex,
  onSelectCell,
  compact = false,
}: SiliconDie3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [explodeFactor, setExplodeFactor] = useState(0.32);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [layerFocus, setLayerFocus] = useState<LayerFocus>('all');
  const [animating, setAnimating] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [hoveredCell, setHoveredCell] = useState<PartialProductCell | null>(null);
  const [hoverTooltip, setHoverTooltip] = useState<HoverTooltipData | null>(null);
  const [webglError, setWebglError] = useState(false);

  const stateRef = useRef({
    partialProducts,
    processNode,
    targetFreqMHz,
    setupWnsNs,
    explodeFactor,
    cameraPreset,
    layerFocus,
    animating,
    selectedCellIndex,
    presetDirty: false,
  });

  stateRef.current.partialProducts = partialProducts;
  stateRef.current.processNode = processNode;
  stateRef.current.targetFreqMHz = targetFreqMHz;
  stateRef.current.setupWnsNs = setupWnsNs;
  stateRef.current.explodeFactor = explodeFactor;
  stateRef.current.layerFocus = layerFocus;
  stateRef.current.animating = animating;
  stateRef.current.selectedCellIndex = selectedCellIndex;

  const onSelectCellRef = useRef(onSelectCell);
  onSelectCellRef.current = onSelectCell;

  const triggerPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    stateRef.current.cameraPreset = preset;
    stateRef.current.presetDirty = true;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL probe
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x080b12);
    scene.fog = new THREE.FogExp2(0x080b12, 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 120);
    camera.position.set(7.4, 6.4, 8.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 0.75, 0);

    controls.addEventListener('start', () => {
      stateRef.current.presetDirty = false;
    });

    // 3-Point Studio Lighting Rig (warm key + cool fill + rim)
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(7, 12, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e293b, 0.85);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-7, 5, -7);
    scene.add(rimLight);

    // Ground Stage & Contact Shadow
    const floorGeo = new THREE.PlaneGeometry(42, 42);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.88,
      metalness: 0.12,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(28, 28, 0x1e293b, 0x0f172a);
    gridHelper.position.y = -0.01;
    scene.add(gridHelper);

    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 7.2),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);

    // Composite Multi-Part Silicon Die Group (bottom-center grounded at y=0)
    const chipGroup = new THREE.Group();
    scene.add(chipGroup);

    // 1. BGA Solder Balls (64 instances at bottom y = 0.09)
    const ballGeo = new THREE.SphereGeometry(0.085, 12, 12);
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xeab308,
      metalness: 0.94,
      roughness: 0.18,
      anisotropy: 0.6,
    });
    const solderBalls = new THREE.InstancedMesh(ballGeo, goldMat, 64);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        _dummy.position.set((c - 3.5) * 0.56, 0.09, (r - 3.5) * 0.56);
        _dummy.scale.setScalar(1);
        _dummy.updateMatrix();
        solderBalls.setMatrixAt(r * 8 + c, _dummy.matrix);
      }
    }
    solderBalls.instanceMatrix.needsUpdate = true;
    solderBalls.computeBoundingSphere();
    chipGroup.add(solderBalls);

    // 2. Beveled BGA Substrate Plate (ExtrudeGeometry)
    const subShape = new THREE.Shape();
    const sHalf = 2.55;
    const corner = 0.22;
    subShape.moveTo(-sHalf + corner, -sHalf);
    subShape.lineTo(sHalf - corner, -sHalf);
    subShape.quadraticCurveTo(sHalf, -sHalf, sHalf, -sHalf + corner);
    subShape.lineTo(sHalf, sHalf - corner);
    subShape.quadraticCurveTo(sHalf, sHalf, sHalf - corner, sHalf);
    subShape.lineTo(-sHalf + corner, sHalf);
    subShape.quadraticCurveTo(-sHalf, sHalf, -sHalf, sHalf - corner);
    subShape.lineTo(-sHalf, -sHalf + corner);
    subShape.quadraticCurveTo(-sHalf, -sHalf, -sHalf + corner, -sHalf);

    const subGeo = new THREE.ExtrudeGeometry(subShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    });
    subGeo.rotateX(Math.PI / 2);
    const substrateMat = new THREE.MeshStandardMaterial({
      color: 0x10382f,
      roughness: 0.52,
      metalness: 0.18,
    });
    const substrateMesh = new THREE.Mesh(subGeo, substrateMat);
    substrateMesh.position.y = 0.36;
    substrateMesh.castShadow = !isSoftwareGl;
    substrateMesh.receiveShadow = true;
    chipGroup.add(substrateMesh);

    // 3. Copper Perimeter I/O Bond Pads (32 pins)
    const padGeo = new THREE.BoxGeometry(0.14, 0.04, 0.26);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.9,
      roughness: 0.22,
    });
    const ioPads = new THREE.InstancedMesh(padGeo, padMat, 32);
    let padIdx = 0;
    for (let i = 0; i < 8; i++) {
      const offset = (i - 3.5) * 0.48;
      // North
      _dummy.position.set(offset, 0.41, -2.18);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      ioPads.setMatrixAt(padIdx++, _dummy.matrix);
      // South
      _dummy.position.set(offset, 0.41, 2.18);
      _dummy.updateMatrix();
      ioPads.setMatrixAt(padIdx++, _dummy.matrix);
      // West
      _dummy.position.set(-2.18, 0.41, offset);
      _dummy.rotation.set(0, Math.PI / 2, 0);
      _dummy.updateMatrix();
      ioPads.setMatrixAt(padIdx++, _dummy.matrix);
      // East
      _dummy.position.set(2.18, 0.41, offset);
      _dummy.updateMatrix();
      ioPads.setMatrixAt(padIdx++, _dummy.matrix);
    }
    ioPads.instanceMatrix.needsUpdate = true;
    ioPads.computeBoundingSphere();
    chipGroup.add(ioPads);

    // 4. Silicon Wafer Die Body
    const waferTex = createProceduralWaferTexture();
    waferTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const dieGroup = new THREE.Group();
    dieGroup.position.y = 0.42;
    chipGroup.add(dieGroup);

    const dieBodyGeo = new THREE.BoxGeometry(3.85, 0.16, 3.85);
    const dieBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x111827,
      map: waferTex,
      roughness: 0.2,
      metalness: 0.65,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
    const dieBody = new THREE.Mesh(dieBodyGeo, dieBodyMat);
    dieBody.position.y = 0.08;
    dieBody.castShadow = !isSoftwareGl;
    dieBody.receiveShadow = true;
    dieGroup.add(dieBody);

    // 5. 64 Partial-Product & Adder Standard-Cell Blocks (InstancedMesh)
    const cellGeo = new THREE.BoxGeometry(0.36, 0.24, 0.36);
    const cellMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.45,
    });
    const cellInstanced = new THREE.InstancedMesh(cellGeo, cellMat, 64);
    cellInstanced.castShadow = !isSoftwareGl;
    cellInstanced.receiveShadow = true;
    cellInstanced.frustumCulled = false;
    dieGroup.add(cellInstanced);

    // 6. Exploded Metal Routing Layers (M1 Horizontal, M2 Vertical, M3 Power Ring)
    const m1Group = new THREE.Group();
    const m1BarGeo = new THREE.BoxGeometry(3.45, 0.035, 0.075);
    const m1Mat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      metalness: 0.88,
      roughness: 0.22,
    });
    const m1Instanced = new THREE.InstancedMesh(m1BarGeo, m1Mat, 8);
    for (let r = 0; r < 8; r++) {
      _dummy.position.set(0, 0, (r - 3.5) * 0.43);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      m1Instanced.setMatrixAt(r, _dummy.matrix);
    }
    m1Instanced.instanceMatrix.needsUpdate = true;
    m1Instanced.computeBoundingSphere();
    m1Group.add(m1Instanced);
    chipGroup.add(m1Group);

    const m2Group = new THREE.Group();
    const m2BarGeo = new THREE.BoxGeometry(0.075, 0.038, 3.45);
    const m2Mat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.88,
      roughness: 0.24,
    });
    const m2Instanced = new THREE.InstancedMesh(m2BarGeo, m2Mat, 8);
    for (let c = 0; c < 8; c++) {
      _dummy.position.set((c - 3.5) * 0.43, 0, 0);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      m2Instanced.setMatrixAt(c, _dummy.matrix);
    }
    m2Instanced.instanceMatrix.needsUpdate = true;
    m2Instanced.computeBoundingSphere();
    m2Group.add(m2Instanced);
    chipGroup.add(m2Group);

    // M3 Power Delivery Network (PDN) Perimeter Ring + Cross Straps
    const pdnGroup = new THREE.Group();
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      metalness: 0.95,
      roughness: 0.16,
      anisotropy: 0.7,
    });
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.05, 0.14), ringMat);
    railTop.position.set(0, 0, -1.78);
    const railBottom = railTop.clone();
    railBottom.position.set(0, 0, 1.78);
    const railLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 3.7), ringMat);
    railLeft.position.set(-1.78, 0, 0);
    const railRight = railLeft.clone();
    railRight.position.set(1.78, 0, 0);
    const strapMid = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.04, 0.09), ringMat);
    pdnGroup.add(railTop, railBottom, railLeft, railRight, strapMid);
    chipGroup.add(pdnGroup);

    // 7. Sapphire Optical Inspection Cover
    const glassGroup = new THREE.Group();
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      metalness: 0.05,
      roughness: 0.08,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 1.0,
      depthWrite: false,
      ior: 1.55,
      thickness: 0.3,
    });
    const glassLid = new THREE.Mesh(new THREE.BoxGeometry(4.05, 0.05, 4.05), glassMat);
    glassLid.renderOrder = 5;
    glassGroup.add(glassLid);
    chipGroup.add(glassGroup);

    // Raycasting for 64 Standard-Cell Blocks & Die Sub-Components
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let lastHoverTime = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      return {
        localX: ev.clientX - rect.left,
        localY: ev.clientY - rect.top,
        width: rect.width,
        height: rect.height,
      };
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 30) return;
      lastHoverTime = now;
      const coords = updatePointer(ev);
      const clampedX = Math.max(12, Math.min(coords.width - 252, coords.localX + 16));
      const clampedY = Math.max(12, Math.min(coords.height - 142, coords.localY + 16));

      raycaster.setFromCamera(pointer, camera);
      const st = stateRef.current;

      // 1. Check 64 Standard-Cell Blocks first when visible
      if (cellInstanced.visible) {
        const cellHits = raycaster.intersectObject(cellInstanced, false);
        if (cellHits.length > 0 && cellHits[0].instanceId !== undefined) {
          const cell = st.partialProducts[cellHits[0].instanceId] ?? null;
          setHoveredCell(cell);
          if (cell) {
            const telemetry = getStandardCellTelemetry(
              cell,
              st.processNode,
              st.targetFreqMHz,
              st.setupWnsNs
            );
            setHoverTooltip({ ...telemetry, x: clampedX, y: clampedY });
            renderer.domElement.style.cursor = 'pointer';
            return;
          }
        }
      }

      setHoveredCell(null);

      // 2. Check routing, PDN, I/O pads, die body, and package substrate
      const structuralTargets: THREE.Object3D[] = [ioPads, dieBody, substrateMesh];
      if (m1Group.visible) structuralTargets.unshift(m1Instanced, m2Instanced, pdnGroup);
      const structHits = raycaster.intersectObjects(structuralTargets, true);

      if (structHits.length > 0) {
        const hitObj = structHits[0].object;
        const hitInstance = structHits[0].instanceId;
        const nodePrefix = st.processNode.toUpperCase();

        if (hitObj === m1Instanced && hitInstance !== undefined) {
          setHoverTooltip({
            cellName: `${nodePrefix}_M1_BUS_TRK_${hitInstance}`,
            instanceLabel: `Metal-1 Horizontal Track #${hitInstance}`,
            gateCount: 8,
            gateDetail: '8-bit row operand interconnect',
            timingPressurePct: Math.min(95, Math.round(32 * (st.targetFreqMHz / 450))),
            timingPressureLabel: st.targetFreqMHz > 650 ? 'Elevated' : 'Nominal',
            delayPs: Math.round(14 * PROCESS_NODES[st.processNode].delayScale),
            x: clampedX,
            y: clampedY,
          });
        } else if (hitObj === m2Instanced && hitInstance !== undefined) {
          setHoverTooltip({
            cellName: `${nodePrefix}_M2_CSA_BUS_${hitInstance}`,
            instanceLabel: `Metal-2 Vertical Column #${hitInstance}`,
            gateCount: 8,
            gateDetail: 'Carry-save vertical routing',
            timingPressurePct: Math.min(95, Math.round(38 * (st.targetFreqMHz / 450))),
            timingPressureLabel: st.targetFreqMHz > 600 ? 'Elevated' : 'Nominal',
            delayPs: Math.round(18 * PROCESS_NODES[st.processNode].delayScale),
            x: clampedX,
            y: clampedY,
          });
        } else if (hitObj.parent === pdnGroup) {
          setHoverTooltip({
            cellName: `${nodePrefix}_PDN_M3_RING`,
            instanceLabel: 'Power Delivery Network Ring',
            gateCount: 64,
            gateDetail: 'VDD / VSS global power straps',
            timingPressurePct: 14,
            timingPressureLabel: 'Nominal',
            delayPs: 0,
            x: clampedX,
            y: clampedY,
          });
        } else if (hitObj === ioPads && hitInstance !== undefined) {
          setHoverTooltip({
            cellName: `${nodePrefix}_IOPAD_DFF_${hitInstance}`,
            instanceLabel: `Perimeter I/O Pad #${hitInstance}`,
            gateCount: 12,
            gateDetail: 'ESD + Input/Output DFF Buffer',
            timingPressurePct: Math.min(92, Math.round(28 * (st.targetFreqMHz / 450))),
            timingPressureLabel: 'Nominal',
            delayPs: Math.round(22 * PROCESS_NODES[st.processNode].delayScale),
            x: clampedX,
            y: clampedY,
          });
        } else if (hitObj === dieBody) {
          setHoverTooltip({
            cellName: `${nodePrefix}_SUBSTRATE_TAP_ARRAY`,
            instanceLabel: 'Monolithic Silicon Die',
            gateCount: st.partialProducts.filter((c) => c.mode !== 'truncated').length * 5,
            gateDetail: 'Well-tap & active standard-cell floor',
            timingPressurePct: st.setupWnsNs < 0 ? 78 : 34,
            timingPressureLabel: st.setupWnsNs < 0 ? 'Critical' : 'Nominal',
            delayPs: Math.round(45 * PROCESS_NODES[st.processNode].delayScale),
            x: clampedX,
            y: clampedY,
          });
        } else {
          setHoverTooltip({
            cellName: 'BGA_64_BT_SUBSTRATE',
            instanceLabel: 'Package Interposer & BGA',
            gateCount: 64,
            gateDetail: '64-ball solder interposer',
            timingPressurePct: 10,
            timingPressureLabel: 'Nominal',
            delayPs: 12,
            x: clampedX,
            y: clampedY,
          });
        }
        renderer.domElement.style.cursor = 'crosshair';
      } else {
        setHoverTooltip(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const handlePointerLeave = () => {
      setHoveredCell(null);
      setHoverTooltip(null);
    };

    const handleClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(cellInstanced, false);
      if (hits.length > 0 && hits[0].instanceId !== undefined) {
        onSelectCellRef.current?.(hits[0].instanceId);
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('click', handleClick);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation & Software-GL Safe Render Loop
    const clock = new THREE.Clock();
    let currentExplode = stateRef.current.explodeFactor;
    let simTime = 0;
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const st = stateRef.current;

      if (st.animating) {
        simTime += delta;
      }

      // Smooth damped layer separation
      currentExplode = THREE.MathUtils.damp(currentExplode, st.explodeFactor, 6.5, delta);
      dieGroup.position.y = 0.42 + currentExplode * 0.25;
      m1Group.position.y = 0.84 + currentExplode * 0.95;
      m2Group.position.y = 0.96 + currentExplode * 1.55;
      pdnGroup.position.y = 1.08 + currentExplode * 2.1;
      glassGroup.position.y = 1.22 + currentExplode * 2.75;

      // Layer visibility focus
      const showCells = st.layerFocus === 'all' || st.layerFocus === 'cells';
      const showRouting = st.layerFocus === 'all' || st.layerFocus === 'routing';
      cellInstanced.visible = showCells;
      m1Group.visible = showRouting;
      m2Group.visible = showRouting;
      pdnGroup.visible = showRouting;

      // Update 64 partial-product standard cell heights & colors
      const cells = st.partialProducts;
      for (let i = 0; i < Math.min(64, cells.length); i++) {
        const cell = cells[i];
        const wave = st.animating
          ? Math.max(0, Math.sin(simTime * 3.4 - cell.weight * 0.42))
          : 0.35;
        const isSelected = st.selectedCellIndex === i;

        let heightScale = 1.0;
        if (cell.mode === 'truncated') {
          heightScale = 0.22;
          _color.setHex(0x334155);
        } else if (cell.mode === 'approx') {
          heightScale = 0.65 + (cell.effectiveBit ? 0.35 + wave * 0.28 : 0);
          _color.setHex(cell.effectiveBit ? 0xf59e0b : 0x78350f);
        } else {
          heightScale = 0.9 + (cell.effectiveBit ? 0.42 + wave * 0.34 : 0.08);
          _color.setHex(cell.effectiveBit ? 0x06b6d4 : 0x164e63);
        }

        if (isSelected) {
          _color.setHex(0x34d399);
          heightScale += 0.35;
        }

        const xPos = (cell.col - 3.5) * 0.43;
        const zPos = (cell.row - 3.5) * 0.43;
        const boxH = 0.24 * heightScale;
        _dummy.position.set(xPos, 0.16 + boxH * 0.5, zPos);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(isSelected ? 1.12 : 1, heightScale, isSelected ? 1.12 : 1);
        _dummy.updateMatrix();
        cellInstanced.setMatrixAt(i, _dummy.matrix);
        cellInstanced.setColorAt(i, _color);
      }
      cellInstanced.instanceMatrix.needsUpdate = true;
      if (cellInstanced.instanceColor) cellInstanced.instanceColor.needsUpdate = true;

      // Gentle ambient rotation when idle
      if (st.animating && !st.presetDirty) {
        chipGroup.rotation.y = Math.sin(simTime * 0.25) * 0.14;
      }

      // Smooth camera preset transitions
      if (st.presetDirty) {
        if (st.cameraPreset === 'iso') {
          _targetPos.set(7.4, 6.4, 8.2);
          _targetLook.set(0, 0.85, 0);
        } else if (st.cameraPreset === 'top') {
          _targetPos.set(0.01, 10.6, 0.1);
          _targetLook.set(0, 0.7, 0);
        } else {
          _targetPos.set(8.6, 2.1, 0.2);
          _targetLook.set(0, 1.1, 0);
        }
        camera.position.lerp(_targetPos, 1 - Math.exp(-5.5 * delta));
        controls.target.lerp(_targetLook, 1 - Math.exp(-5.5 * delta));
        if (camera.position.distanceTo(_targetPos) < 0.05) {
          st.presetDirty = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('click', handleClick);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      envTexture.dispose();
      waferTex.dispose();
      shadowTex.dispose();
      subGeo.dispose();
      substrateMat.dispose();
      ballGeo.dispose();
      goldMat.dispose();
      padGeo.dispose();
      padMat.dispose();
      dieBodyGeo.dispose();
      dieBodyMat.dispose();
      cellGeo.dispose();
      cellMat.dispose();
      m1BarGeo.dispose();
      m1Mat.dispose();
      m2BarGeo.dispose();
      m2Mat.dispose();
      glassMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full min-h-[420px] flex flex-col items-center justify-center bg-[#0B101B] border border-slate-800 rounded-xl p-6 text-center">
        <p className="font-display text-lg font-semibold text-slate-100">3D Silicon Viewport Unavailable</p>
        <p className="text-sm text-slate-400 mt-1 max-w-md">
          WebGL rendering is unavailable in this browser context. All ML predictions, circuit matrices, and OpenROAD outputs remain active.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`SiliconDie3D relative w-full overflow-hidden rounded-xl border border-slate-800 bg-[#080B12] ${
        compact ? 'h-[400px]' : 'h-[540px] lg:h-[620px]'
      }`}
    >
      {/* Dedicated isolated WebGL mount ref */}
      <div ref={mountRef} className="w-full h-full" />

      {/* On-Hover Floating Standard-Cell & Component Tooltip */}
      {hoverTooltip && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute z-20 w-[240px] rounded-lg border border-cyan-500/40 bg-[#0A0F1A]/95 p-3 shadow-lg"
          style={{
            left: `${hoverTooltip.x}px`,
            top: `${hoverTooltip.y}px`,
          }}
        >
          <div className="text-[11px] font-mono font-semibold text-cyan-300 truncate">
            {hoverTooltip.cellName}
          </div>
          <div className="text-[11px] text-slate-400 truncate mt-0.5">
            {hoverTooltip.instanceLabel}
          </div>

          <div className="mt-2 pt-2 border-t border-slate-800 space-y-1.5 text-[11px] font-mono tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Gate Count</span>
              <span className="text-slate-100 font-semibold">
                {hoverTooltip.gateCount} gates
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Timing Pressure</span>
              <span
                className={`font-semibold ${
                  hoverTooltip.timingPressureLabel === 'Critical'
                    ? 'text-rose-400'
                    : hoverTooltip.timingPressureLabel === 'Elevated'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {hoverTooltip.timingPressurePct}% · {hoverTooltip.timingPressureLabel}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Local Delay</span>
              <span className="text-slate-200">{hoverTooltip.delayPs} ps</span>
            </div>
          </div>

          <div className="mt-2 pt-1.5 border-t border-slate-800/80 text-[10px] text-slate-400 truncate">
            {hoverTooltip.gateDetail}
          </div>
        </div>
      )}

      {/* Top-Left Spec Telemetry Overlay (Static text, zero pills, zero backdrop-blur) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-xs bg-[#0B101B]/90 border border-slate-800/90 rounded-lg px-3.5 py-2.5">
        <div className="text-xs font-medium text-cyan-400 tracking-wide">
          {topologyName}
        </div>
        <div className="mt-0.5 text-xs font-mono text-slate-300 tabular-nums">
          {processNode.toUpperCase()} · {dieWidthUm.toFixed(1)} × {dieHeightUm.toFixed(1)} µm
        </div>
        {hoveredCell ? (
          <div className="mt-2 pt-2 border-t border-slate-800 text-xs font-mono text-slate-200 tabular-nums">
            Cell P[{hoveredCell.row},{hoveredCell.col}] · w=2^{hoveredCell.weight} · {hoveredCell.gateType}
          </div>
        ) : (
          <div className="mt-1.5 text-[11px] text-slate-400">
            Hover any 3D cell or layer to inspect · Click to lock
          </div>
        )}
      </div>

      {/* Top-Right Compact Legend */}
      <div className="pointer-events-none absolute top-4 right-4 z-10 hidden sm:flex items-center gap-4 bg-[#0B101B]/90 border border-slate-800/90 rounded-lg px-3 py-2 text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-cyan-400 inline-block" />
          Exact Active
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
          Approx Cell
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-600 inline-block" />
          Truncated
        </span>
      </div>

      {/* Collapsible Bottom Control Dock */}
      <div
        className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center transition-transform duration-200"
        style={{
          width: 'min(860px, 94%)',
          transform: dockOpen ? 'translate(-50%, 0)' : 'translate(-50%, calc(100% - 34px))',
        }}
      >
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="px-3.5 py-1 text-xs font-medium text-slate-200 bg-[#0F1624] border border-b-0 border-slate-700/80 rounded-t-lg hover:text-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
        >
          {dockOpen ? '▾ Hide 3D Controls' : '▴ Show 3D Controls'}
        </button>

        <div className="w-full bg-[#0B101B]/95 border border-slate-700/80 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-[170px]">
            <label htmlFor="explode-slider" className="text-xs font-medium text-slate-300 whitespace-nowrap">
              Exploded Stack
            </label>
            <input
              id="explode-slider"
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={explodeFactor}
              onChange={(e) => setExplodeFactor(Number(e.target.value))}
              className="silicon-slider w-24"
            />
            <span className="text-xs font-mono text-cyan-400 w-9 text-right tabular-nums">
              {Math.round(explodeFactor * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-1 bg-[#111827] p-0.5 rounded-md border border-slate-800">
            {(['iso', 'top', 'side'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => triggerPreset(preset)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  cameraPreset === preset
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {preset === 'iso' ? 'Isometric' : preset === 'top' ? 'Top Layout' : 'Cross-Section'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#111827] p-0.5 rounded-md border border-slate-800">
            {(['all', 'cells', 'routing'] as const).map((layer) => (
              <button
                key={layer}
                type="button"
                onClick={() => setLayerFocus(layer)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  layerFocus === layer
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {layer === 'all' ? 'All Layers' : layer === 'cells' ? 'Std Cells' : 'M1–M3 Routing'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAnimating((v) => !v)}
            className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              animating
                ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                : 'border-slate-700 bg-slate-800/80 text-slate-300'
            }`}
          >
            {animating ? 'Pause Pulse' : 'Play Pulse'}
          </button>
        </div>
      </div>
    </div>
  );
}
