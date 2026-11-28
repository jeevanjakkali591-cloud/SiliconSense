(function () {
  'use strict';

  function createSiliconSenseScene(options) {
    var container = options.container;
    var onFallback = options.onFallback;

    if (!container || typeof THREE === 'undefined') {
      if (onFallback) onFallback();
      return null;
    }

    var isSoftwareGl = (function () {
      try {
        var c = document.createElement('canvas');
        var gl = c.getContext('webgl2') || c.getContext('webgl');
        if (!gl) return true;
        var ext = gl.getExtension('WEBGL_debug_renderer_info');
        var gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        var lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch (e) {
        return true;
      }
    })();

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch (e) {
      if (onFallback) onFallback();
      return null;
    }

    var width = container.clientWidth || window.innerWidth;
    var height = container.clientHeight || window.innerHeight;

    renderer.setSize(width, height);
    // Performance rule: cap pixel ratio at 2 (1 on software GL)
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    container.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0e14);
    scene.fog = new THREE.FogExp2(0x0b0e14, 0.036);

    // Studio environment reflections so metallic silver & copper text gleam realistically
    if (typeof THREE.RoomEnvironment === 'function') {
      var pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    var camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    function computeCamZ(w) {
      if (w < 480) return 11.4;
      if (w < 768) return 9.8;
      return 8.6;
    }
    var baseCam = { x: 0, y: 0.55, z: computeCamZ(width) };
    var lookTarget = new THREE.Vector3(0, 0.2, 0);
    camera.position.set(baseCam.x, baseCam.y, baseCam.z);
    camera.lookAt(lookTarget);

    // 3-Point EDA Studio Lighting + Traveling Light Sweep
    var hemi = new THREE.HemisphereLight(0x7f9bff, 0x0b0e14, 0.85);
    scene.add(hemi);

    var keyLight = new THREE.DirectionalLight(0xfff0df, 1.65);
    keyLight.position.set(5, 8, 6);
    scene.add(keyLight);

    var rimLight = new THREE.DirectionalLight(0x7f9bff, 1.25);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    var sweepLight = new THREE.PointLight(0xffffff, 2.8, 10, 1.8);
    sweepLight.position.set(-5, 2.2, 2.8);
    scene.add(sweepLight);

    // Master tilted rig for mouse / touch drift
    var stageRig = new THREE.Group();
    scene.add(stageRig);

    // =========================================================================
    // 1. Copper particles (<= 300) & thin ambient circuit traces
    // =========================================================================
    var particleCount = 220;
    var pPos = new Float32Array(particleCount * 3);
    var pCol = new Float32Array(particleCount * 3);
    var colCopper = new THREE.Color(0xe0904f);
    var colBlue = new THREE.Color(0x7f9bff);

    for (var i = 0; i < particleCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 16;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 9;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 10 - 1;
      var pc = i % 4 === 0 ? colBlue : colCopper;
      pCol[i * 3] = pc.r;
      pCol[i * 3 + 1] = pc.g;
      pCol[i * 3 + 2] = pc.b;
    }

    var particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    particleGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    var particleMat = new THREE.PointsMaterial({
      size: 0.055,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      sizeAttenuation: true,
    });
    var particleField = new THREE.Points(particleGeo, particleMat);
    stageRig.add(particleField);

    // Background thin copper circuit traces
    var bgTracePoints = [];
    for (var tr = 0; tr < 14; tr++) {
      var side = tr % 2 === 0 ? -1 : 1;
      var yLevel = -2.3 + (tr % 7) * 0.72;
      var xStart = side * 1.4;
      var xMid = side * (3.0 + (tr % 3) * 0.9);
      var xEnd = side * 6.8;
      bgTracePoints.push(new THREE.Vector3(xStart, yLevel, -2.8));
      bgTracePoints.push(new THREE.Vector3(xMid, yLevel, -2.8));
      bgTracePoints.push(new THREE.Vector3(xMid, yLevel, -2.8));
      bgTracePoints.push(new THREE.Vector3(xEnd, yLevel + side * 0.35, -3.4));
    }
    var bgTraceGeo = new THREE.BufferGeometry().setFromPoints(bgTracePoints);
    var bgTraceMat = new THREE.LineBasicMaterial({
      color: 0xe0904f,
      transparent: true,
      opacity: 0,
    });
    var bgTraces = new THREE.LineSegments(bgTraceGeo, bgTraceMat);
    stageRig.add(bgTraces);

    // =========================================================================
    // 2. 3D Name "SiliconSense" (TextGeometry per letter with scattered assembly)
    // =========================================================================
    var textAnchor = new THREE.Group();
    textAnchor.position.set(0, 0.65, 0.2);
    stageRig.add(textAnchor);

    var textFloatGroup = new THREE.Group();
    textAnchor.add(textFloatGroup);

    var silverMat = new THREE.MeshStandardMaterial({
      color: 0xe8eef9,
      metalness: 0.88,
      roughness: 0.2,
      emissive: 0x1d2638,
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0,
    });

    var copperTextMat = new THREE.MeshStandardMaterial({
      color: 0xe0904f,
      metalness: 0.84,
      roughness: 0.22,
      emissive: 0xb85a1c,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0,
    });

    var letterEntries = [];
    var textBuilt = false;

    function buildTextFromFont(font) {
      if (textBuilt) return;
      textBuilt = true;

      var word = 'SiliconSense';
      var size = 0.72;
      var height = 0.14;
      var cursorX = 0;
      var tempEntries = [];

      for (var c = 0; c < word.length; c++) {
        var ch = word[c];
        var geo = new THREE.TextGeometry(ch, {
          font: font,
          size: size,
          depth: height,
          height: height,
          curveSegments: 5,
          bevelEnabled: true,
          bevelThickness: 0.022,
          bevelSize: 0.015,
          bevelSegments: 2,
        });
        geo.computeBoundingBox();
        var bb = geo.boundingBox;
        var charWidth = bb ? bb.max.x - bb.min.x : 0.45;
        var centerOffsetX = bb ? (bb.min.x + bb.max.x) * 0.5 : 0;
        var centerOffsetY = bb ? (bb.min.y + bb.max.y) * 0.5 : 0;
        geo.translate(-centerOffsetX, -centerOffsetY, -height * 0.5);

        var isSense = c >= 7;
        var mesh = new THREE.Mesh(geo, isSense ? copperTextMat : silverMat);
        var advance = charWidth + (ch === 'i' || ch === 'l' ? 0.07 : 0.09);
        var targetX = cursorX + charWidth * 0.5;
        cursorX += advance;

        // Scattered starting pose for fragment assembly
        var angle = (c / word.length) * Math.PI * 2 + 0.5;
        var spreadR = 2.6 + (c % 3) * 0.85;
        var startPos = new THREE.Vector3(
          targetX + Math.cos(angle) * spreadR,
          Math.sin(angle * 1.4) * 1.7,
          1.4 + (c % 4) * 0.7
        );
        var startRot = new THREE.Euler(
          (c % 2 === 0 ? 1 : -1) * 0.9,
          (c % 3 - 1) * 1.1,
          (c % 2 === 0 ? -1 : 1) * 0.6
        );

        textFloatGroup.add(mesh);
        tempEntries.push({
          mesh: mesh,
          targetX: targetX,
          startPos: startPos,
          startRot: startRot,
        });
      }

      var totalWidth = cursorX - 0.08;
      for (var k = 0; k < tempEntries.length; k++) {
        tempEntries[k].targetX -= totalWidth * 0.5;
        tempEntries[k].startPos.x -= totalWidth * 0.5;
        tempEntries[k].mesh.position.set(tempEntries[k].targetX, 0, 0);
        letterEntries.push(tempEntries[k]);
      }

      // Scale 3D text responsively to viewport width
      var fitScale = Math.min(1, (width / 1100) * 1.05);
      textAnchor.scale.setScalar(Math.max(0.48, fitScale));
    }

    // =========================================================================
    // 3. 3D Silicon CHIP (dark blue die, copper edge, gold pins, glowing traces)
    // =========================================================================
    var chipGroup = new THREE.Group();
    chipGroup.position.set(0, -1.05, 0.1);
    chipGroup.visible = false;
    stageRig.add(chipGroup);

    function createChipTopTexture() {
      var canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      var ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f1d3d';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = 'rgba(127, 155, 255, 0.25)';
        ctx.lineWidth = 1;
        for (var g = 0; g <= 256; g += 16) {
          ctx.beginPath();
          ctx.moveTo(0, g);
          ctx.lineTo(256, g);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(g, 0);
          ctx.lineTo(g, 256);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(224, 144, 79, 0.5)';
        ctx.lineWidth = 2;
        ctx.strokeRect(10, 10, 236, 236);
      }
      var tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    var chipTex = createChipTopTexture();
    var dieMat = new THREE.MeshStandardMaterial({
      color: 0x152852,
      map: chipTex,
      roughness: 0.26,
      metalness: 0.65,
    });
    var dieMesh = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.18, 2.55), dieMat);
    chipGroup.add(dieMesh);

    var copperEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xe0904f,
      metalness: 0.9,
      roughness: 0.22,
    });
    var edgeN = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 0.08), copperEdgeMat);
    edgeN.position.set(0, 0, -1.31);
    var edgeS = edgeN.clone();
    edgeS.position.set(0, 0, 1.31);
    var edgeW = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 2.7), copperEdgeMat);
    edgeW.position.set(-1.31, 0, 0);
    var edgeE = edgeW.clone();
    edgeE.position.set(1.31, 0, 0);
    chipGroup.add(edgeN, edgeS, edgeW, edgeE);

    // 32 Gold pins around all 4 sides
    var pinGeo = new THREE.BoxGeometry(0.09, 0.05, 0.22);
    var goldPinMat = new THREE.MeshStandardMaterial({
      color: 0xefc050,
      metalness: 0.94,
      roughness: 0.18,
    });
    var pinsMesh = new THREE.InstancedMesh(pinGeo, goldPinMat, 32);
    var pinDummy = new THREE.Object3D();
    var pIdx = 0;
    for (var pSide = 0; pSide < 8; pSide++) {
      var off = (pSide - 3.5) * 0.28;
      pinDummy.position.set(off, -0.02, -1.44);
      pinDummy.rotation.set(0, 0, 0);
      pinDummy.updateMatrix();
      pinsMesh.setMatrixAt(pIdx++, pinDummy.matrix);

      pinDummy.position.set(off, -0.02, 1.44);
      pinDummy.updateMatrix();
      pinsMesh.setMatrixAt(pIdx++, pinDummy.matrix);

      pinDummy.position.set(-1.44, -0.02, off);
      pinDummy.rotation.set(0, Math.PI / 2, 0);
      pinDummy.updateMatrix();
      pinsMesh.setMatrixAt(pIdx++, pinDummy.matrix);

      pinDummy.position.set(1.44, -0.02, off);
      pinDummy.updateMatrix();
      pinsMesh.setMatrixAt(pIdx++, pinDummy.matrix);
    }
    pinsMesh.instanceMatrix.needsUpdate = true;
    chipGroup.add(pinsMesh);

    // Glowing circuit traces on top of the chip
    var chipTracePts = [];
    for (var ct = -3; ct <= 3; ct++) {
      var zc = ct * 0.3;
      chipTracePts.push(new THREE.Vector3(-1.1, 0.1, zc));
      chipTracePts.push(new THREE.Vector3(-0.35, 0.1, zc));
      chipTracePts.push(new THREE.Vector3(-0.35, 0.1, zc));
      chipTracePts.push(new THREE.Vector3(0.35, 0.1, -zc * 0.7));
      chipTracePts.push(new THREE.Vector3(0.35, 0.1, -zc * 0.7));
      chipTracePts.push(new THREE.Vector3(1.1, 0.1, -zc * 0.7));
    }
    var chipTraceGeo = new THREE.BufferGeometry().setFromPoints(chipTracePts);
    var chipTraceMat = new THREE.LineBasicMaterial({
      color: 0x7f9bff,
      transparent: true,
      opacity: 0.85,
    });
    var chipTraces = new THREE.LineSegments(chipTraceGeo, chipTraceMat);
    chipGroup.add(chipTraces);

    // =========================================================================
    // 4. Glowing 3D Neural-Network BRAIN (<= 150 nodes) + Data Beams to Chip
    // =========================================================================
    var brainGroup = new THREE.Group();
    brainGroup.position.set(0, 0.32, 0.1);
    brainGroup.scale.setScalar(0.001);
    brainGroup.visible = false;
    stageRig.add(brainGroup);

    var brainNodes = [];
    var nodeCount = 136; // <= 150 cap
    for (var n = 0; n < nodeCount; n++) {
      var hemiSide = n % 2 === 0 ? -1 : 1;
      // Distribute inside a two-hemisphere cerebral volume
      var u = Math.random() * Math.PI * 2;
      var v = Math.acos(2 * Math.random() - 1);
      var rShell = 0.55 + 0.45 * Math.cbrt(Math.random());

      var lx = Math.sin(v) * Math.cos(u) * 0.56 * rShell;
      var ly = Math.cos(v) * 0.62 * rShell;
      var lz = Math.sin(v) * Math.sin(u) * 0.86 * rShell;

      // Push hemispheres apart for clear longitudinal fissure
      var bx = hemiSide * (0.12 + Math.abs(lx));
      // Subtle cortical fold modulation
      var fold = 1 + 0.08 * Math.sin(lx * 7 + lz * 6);
      var pos = new THREE.Vector3(bx * fold, ly * fold + 0.08, lz * fold);
      brainNodes.push(pos);
    }

    var nodeGeo = new THREE.SphereGeometry(0.032, 8, 8);
    var nodeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    var brainNodesMesh = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeCount);
    var nodeDummy = new THREE.Object3D();
    var nodeColor = new THREE.Color();
    for (var ni = 0; ni < nodeCount; ni++) {
      nodeDummy.position.copy(brainNodes[ni]);
      nodeDummy.scale.setScalar(0.85 + (ni % 4) * 0.14);
      nodeDummy.updateMatrix();
      brainNodesMesh.setMatrixAt(ni, nodeDummy.matrix);
      nodeColor.setHex(ni % 5 === 0 ? 0xe0904f : 0x7f9bff);
      brainNodesMesh.setColorAt(ni, nodeColor);
    }
    brainNodesMesh.instanceMatrix.needsUpdate = true;
    if (brainNodesMesh.instanceColor) brainNodesMesh.instanceColor.needsUpdate = true;
    brainGroup.add(brainNodesMesh);

    // Connect nearby brain nodes with thin lines + select edges for traveling pulses
    var edgePositions = [];
    var pulseEdges = [];
    for (var a = 0; a < nodeCount; a++) {
      var links = 0;
      for (var b = a + 1; b < nodeCount; b++) {
        var dist = brainNodes[a].distanceTo(brainNodes[b]);
        if (dist < 0.44 && links < 3) {
          edgePositions.push(
            brainNodes[a].x,
            brainNodes[a].y,
            brainNodes[a].z,
            brainNodes[b].x,
            brainNodes[b].y,
            brainNodes[b].z
          );
          if ((a + b) % 4 === 0 && pulseEdges.length < 38) {
            pulseEdges.push({
              from: brainNodes[a],
              to: brainNodes[b],
              speed: 0.65 + ((a * 7) % 5) * 0.14,
              offset: (a * 0.23) % 1,
            });
          }
          links++;
        }
      }
    }

    var edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));
    var edgeMat = new THREE.LineBasicMaterial({
      color: 0x7f9bff,
      transparent: true,
      opacity: 0.34,
    });
    var brainEdges = new THREE.LineSegments(edgeGeo, edgeMat);
    brainGroup.add(brainEdges);

    // Synaptic energy pulses traveling along brain lines
    var pulseCount = pulseEdges.length;
    var pulseGeo = new THREE.SphereGeometry(0.028, 6, 6);
    var pulseMat = new THREE.MeshBasicMaterial({
      color: 0xe0904f,
      transparent: true,
      opacity: 0.95,
    });
    var pulseInstanced = new THREE.InstancedMesh(pulseGeo, pulseMat, Math.max(1, pulseCount));
    brainGroup.add(pulseInstanced);

    // Thin light beams connecting brain down into the silicon chip
    var beamGroup = new THREE.Group();
    beamGroup.visible = false;
    stageRig.add(beamGroup);

    var beamSpecs = [];
    var beamPts = [];
    for (var bm = 0; bm < 14; bm++) {
      var sideSign = bm % 2 === 0 ? -1 : 1;
      var topX = sideSign * (0.18 + (bm % 7) * 0.08);
      var topZ = ((bm % 5) - 2) * 0.26;
      var botX = topX * 1.65;
      var botZ = topZ * 1.45;
      var startV = new THREE.Vector3(topX, 0.48, topZ + 0.1);
      var endV = new THREE.Vector3(botX, -0.48, botZ + 0.1);
      beamPts.push(startV.x, startV.y, startV.z, endV.x, endV.y, endV.z);
      beamSpecs.push({
        start: startV,
        end: endV,
        speed: 0.8 + (bm % 4) * 0.22,
        phase: (bm * 0.19) % 1,
      });
    }

    var beamLineGeo = new THREE.BufferGeometry();
    beamLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(beamPts, 3));
    var beamLineMat = new THREE.LineBasicMaterial({
      color: 0x7f9bff,
      transparent: true,
      opacity: 0,
    });
    var beamLines = new THREE.LineSegments(beamLineGeo, beamLineMat);
    beamGroup.add(beamLines);

    var beamPacketGeo = new THREE.SphereGeometry(0.03, 6, 6);
    var beamPacketMat = new THREE.MeshBasicMaterial({
      color: 0xe0904f,
      transparent: true,
      opacity: 0,
    });
    var beamPackets = new THREE.InstancedMesh(beamPacketGeo, beamPacketMat, beamSpecs.length);
    beamGroup.add(beamPackets);

    // =========================================================================
    // Animatable state exposed to intro.js GSAP timeline
    // =========================================================================
    var animState = {
      particleOpacity: 0,
      textAssemble: 0, // 0 = scattered fragments, 1 = assembled word
      textOpacity: 0,
      textLift: 0, // 0 = center hero, 1 = moved up & back
      chipRise: 0, // 0 = below screen, 1 = seated
      brainReveal: 0, // 0 = hidden, 1 = full glowing scale
      beamOpacity: 0,
      diveProgress: 0,
    };

    var pointerTarget = { x: 0, y: 0 };
    var pointerCurrent = { x: 0, y: 0 };
    var isTouchLike = window.matchMedia('(pointer: coarse)').matches;

    function onPointerMove(ev) {
      if (isTouchLike) return;
      pointerTarget.x = (ev.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.y = (ev.clientY / window.innerHeight) * 2 - 1;
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    var reducedMotion = false;
    var tabHidden = false;
    var elapsedTime = 0;
    var lastTime = performance.now();
    var frameId = 0;
    var disposed = false;

    var tempDummy = new THREE.Object3D();
    var tempPos = new THREE.Vector3();

    function applyStateToScene(dt) {
      if (!reducedMotion && !tabHidden) {
        elapsedTime += dt;
      }

      // 1. Particles & background traces fade
      particleMat.opacity = animState.particleOpacity * 0.72;
      bgTraceMat.opacity = animState.particleOpacity * 0.36;
      if (!reducedMotion) {
        particleField.rotation.y = elapsedTime * 0.025;
      }

      // 2. 3D Text assembly, float, light sweep, and upward lift
      silverMat.opacity = animState.textOpacity;
      copperTextMat.opacity = animState.textOpacity;

      var assembleT = animState.textAssemble;
      for (var li = 0; li < letterEntries.length; li++) {
        var entry = letterEntries[li];
        var m = entry.mesh;
        if (assembleT >= 0.999) {
          m.position.set(entry.targetX, 0, 0);
          m.rotation.set(0, 0, 0);
        } else {
          m.position.set(
            THREE.MathUtils.lerp(entry.startPos.x, entry.targetX, assembleT),
            THREE.MathUtils.lerp(entry.startPos.y, 0, assembleT),
            THREE.MathUtils.lerp(entry.startPos.z, 0, assembleT)
          );
          m.rotation.set(
            THREE.MathUtils.lerp(entry.startRot.x, 0, assembleT),
            THREE.MathUtils.lerp(entry.startRot.y, 0, assembleT),
            THREE.MathUtils.lerp(entry.startRot.z, 0, assembleT)
          );
        }
      }

      // Upward & backward move when chip arrives
      var lift = animState.textLift;
      textAnchor.position.set(0, THREE.MathUtils.lerp(0.65, 2.28, lift), THREE.MathUtils.lerp(0.2, -0.55, lift));

      if (!reducedMotion && assembleT > 0.8) {
        textFloatGroup.position.y = Math.sin(elapsedTime * 1.15) * 0.06;
        textFloatGroup.rotation.y = Math.sin(elapsedTime * 0.55) * 0.065; // a few degrees
        textFloatGroup.rotation.x = Math.cos(elapsedTime * 0.45) * 0.025;
      } else {
        textFloatGroup.position.y = 0;
        textFloatGroup.rotation.set(0, 0, 0);
      }

      // Soft light sweep across the 3D letters
      if (!reducedMotion) {
        var sweepCycle = ((elapsedTime * 0.42) % 2.4) - 1.2;
        sweepLight.position.x = sweepCycle * 4.5;
        sweepLight.position.y = textAnchor.position.y + 0.4;
      } else {
        sweepLight.position.set(0.8, textAnchor.position.y + 0.4, 2.8);
      }

      // 3. Silicon Chip rising from below
      chipGroup.visible = animState.chipRise > 0.005;
      if (chipGroup.visible) {
        var cFloat = reducedMotion ? 0 : Math.sin(elapsedTime * 0.95) * 0.05;
        chipGroup.position.y = THREE.MathUtils.lerp(-4.0, -0.58, animState.chipRise) + cFloat;
        chipGroup.rotation.y = reducedMotion ? 0.35 : 0.35 + elapsedTime * 0.18;
      }

      // 4. Neural-Network Brain above the chip
      brainGroup.visible = animState.brainReveal > 0.01;
      if (brainGroup.visible) {
        var bScale = Math.max(0.001, animState.brainReveal);
        brainGroup.scale.setScalar(bScale);
        brainGroup.position.y = 0.72 + (reducedMotion ? 0 : Math.sin(elapsedTime * 1.1 + 1.0) * 0.045);
        brainGroup.rotation.y = reducedMotion ? -0.25 : -0.25 - elapsedTime * 0.16;

        // Traveling synaptic energy pulses along brain lines
        for (var pi = 0; pi < pulseCount; pi++) {
          var edge = pulseEdges[pi];
          var prog = reducedMotion ? 0.5 : (elapsedTime * edge.speed + edge.offset) % 1;
          tempPos.lerpVectors(edge.from, edge.to, prog);
          tempDummy.position.copy(tempPos);
          tempDummy.scale.setScalar(1);
          tempDummy.updateMatrix();
          pulseInstanced.setMatrixAt(pi, tempDummy.matrix);
        }
        pulseInstanced.instanceMatrix.needsUpdate = true;
      }

      // 5. Light beams & data packets linking brain down into chip
      beamGroup.visible = animState.beamOpacity > 0.01;
      if (beamGroup.visible) {
        beamLineMat.opacity = animState.beamOpacity * 0.52;
        beamPacketMat.opacity = animState.beamOpacity * 0.92;
        for (var bi = 0; bi < beamSpecs.length; bi++) {
          var bm = beamSpecs[bi];
          var bp = reducedMotion ? 0.5 : (elapsedTime * bm.speed + bm.phase) % 1;
          tempPos.lerpVectors(bm.start, bm.end, bp);
          tempDummy.position.copy(tempPos);
          tempDummy.scale.setScalar(1);
          tempDummy.updateMatrix();
          beamPackets.setMatrixAt(bi, tempDummy.matrix);
        }
        beamPackets.instanceMatrix.needsUpdate = true;
      }

      // 6. Mouse tilt / touch autonomous drift
      if (!reducedMotion) {
        if (isTouchLike) {
          pointerTarget.x = Math.sin(elapsedTime * 0.35) * 0.42;
          pointerTarget.y = Math.cos(elapsedTime * 0.28) * 0.32;
        }
        var damp = 1 - Math.exp(-4.0 * dt);
        pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * damp;
        pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * damp;
        stageRig.rotation.y = pointerCurrent.x * 0.09;
        stageRig.rotation.x = pointerCurrent.y * 0.06;
      } else {
        stageRig.rotation.set(0, 0, 0);
      }

      // 7. Camera dive into the chip on Continue
      if (animState.diveProgress > 0) {
        var dp = animState.diveProgress;
        camera.position.set(
          THREE.MathUtils.lerp(baseCam.x, 0, dp),
          THREE.MathUtils.lerp(baseCam.y, -0.1, dp),
          THREE.MathUtils.lerp(baseCam.z, 1.35, dp)
        );
        camera.lookAt(
          0,
          THREE.MathUtils.lerp(lookTarget.y, -0.58, dp),
          THREE.MathUtils.lerp(lookTarget.z, 0.1, dp)
        );
      }

      renderer.render(scene, camera);
    }

    function afterDraw(cb) {
      var gl = renderer.getContext();
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      var sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      var poll = function () {
        if (disposed) return;
        var status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed || reducedMotion || tabHidden) return;
      var now = performance.now();
      var dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      applyStateToScene(dt);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    function startLoop() {
      if (!reducedMotion && !tabHidden && !disposed) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        lastTime = performance.now();
        tick();
      }
    }

    function onVisibilityChange() {
      tabHidden = document.hidden;
      if (tabHidden) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
      } else if (!reducedMotion) {
        startLoop();
      }
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

    function onResize() {
      if (disposed) return;
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || window.innerHeight;
      baseCam.z = computeCamZ(width);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      var fitScale = Math.min(1, (width / 1100) * 1.05);
      textAnchor.scale.setScalar(Math.max(0.48, fitScale));

      if (animState.diveProgress === 0) {
        camera.position.set(baseCam.x, baseCam.y, baseCam.z);
        camera.lookAt(lookTarget);
      }
      if (reducedMotion) {
        applyStateToScene(0);
      }
    }
    window.addEventListener('resize', onResize);

    // Load local offline Three.js typeface font JSON
    var fontPromise = new Promise(function (resolve) {
      if (typeof THREE.FontLoader !== 'function' || typeof THREE.TextGeometry !== 'function') {
        resolve(false);
        return;
      }
      var loader = new THREE.FontLoader();
      loader.load(
        'assets/vendor/helvetiker_bold.typeface.json',
        function (font) {
          buildTextFromFont(font);
          if (reducedMotion) {
            applyStateToScene(0);
          }
          resolve(true);
        },
        undefined,
        function () {
          resolve(false);
        }
      );
    });

    return {
      ready: fontPromise,
      animState: animState,
      startLoop: startLoop,
      renderOnce: function () {
        applyStateToScene(0);
      },
      setFinalStaticPose: function () {
        animState.particleOpacity = 1;
        animState.textAssemble = 1;
        animState.textOpacity = 1;
        animState.textLift = 1;
        animState.chipRise = 1;
        animState.brainReveal = 1;
        animState.beamOpacity = 1;
        animState.diveProgress = 0;
        camera.position.set(baseCam.x, baseCam.y, baseCam.z);
        camera.lookAt(lookTarget);
        applyStateToScene(0);
      },
      setReducedMotion: function (enabled) {
        reducedMotion = Boolean(enabled);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        if (reducedMotion) {
          applyStateToScene(0);
        } else {
          startLoop();
        }
      },
      resetCamera: function () {
        animState.diveProgress = 0;
        camera.position.set(baseCam.x, baseCam.y, baseCam.z);
        camera.lookAt(lookTarget);
        applyStateToScene(0);
      },
      dispose: function () {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        particleGeo.dispose();
        particleMat.dispose();
        bgTraceGeo.dispose();
        bgTraceMat.dispose();
        silverMat.dispose();
        copperTextMat.dispose();
        chipTex.dispose();
        dieMat.dispose();
        copperEdgeMat.dispose();
        pinGeo.dispose();
        goldPinMat.dispose();
        chipTraceGeo.dispose();
        chipTraceMat.dispose();
        nodeGeo.dispose();
        nodeMat.dispose();
        edgeGeo.dispose();
        edgeMat.dispose();
        pulseGeo.dispose();
        pulseMat.dispose();
        beamLineGeo.dispose();
        beamLineMat.dispose();
        beamPacketGeo.dispose();
        beamPacketMat.dispose();
        renderer.dispose();
      },
    };
  }

  window.createSiliconSenseScene = createSiliconSenseScene;
})();
