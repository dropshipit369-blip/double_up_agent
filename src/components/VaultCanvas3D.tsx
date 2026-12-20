import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from '../services/soundEngine';

interface VaultCanvas3DProps {
  currentFlip: number;
  currentBalance: number;
  targetBalance: number;
  lockedSteps: Record<number, boolean>;
  activeStageStep: number | 'COMPLETE';
  salesCount: number;
  forgePulseCount: number;
  isCelebrating: boolean;
  onSelectStepFrom3D?: (stepId: 1 | 2 | 3 | 4 | 5) => void;
}

// Pre-allocated scratch math objects outside the render loop (Zero GC)
const _dummy = new THREE.Object3D();
const _colorGold = new THREE.Color(0xf5b942);
const _colorEmber = new THREE.Color(0xea580c);
const _colorOnyx = new THREE.Color(0x181822);

export const VaultCanvas3D: React.FC<VaultCanvas3DProps> = ({
  currentFlip,
  currentBalance,
  targetBalance,
  lockedSteps,
  activeStageStep,
  salesCount,
  forgePulseCount,
  isCelebrating,
  onSelectStepFrom3D,
}) => {
  const canvasMountRef = useRef<HTMLDivElement>(null);

  // Store latest props in ref so WebGL loop reads live state without re-mounting
  const stateRef = useRef({
    currentFlip,
    currentBalance,
    targetBalance,
    lockedSteps,
    activeStageStep,
    salesCount,
    forgePulseCount,
    isCelebrating,
    burstEnergy: 0,
    lastPulseCount: forgePulseCount,
    pointerX: 0,
    pointerY: 0,
  });

  useEffect(() => {
    const prevPulse = stateRef.current.lastPulseCount;
    const boost = forgePulseCount > prevPulse ? 1.35 : stateRef.current.burstEnergy;
    stateRef.current = {
      ...stateRef.current,
      currentFlip,
      currentBalance,
      targetBalance,
      lockedSteps,
      activeStageStep,
      salesCount,
      forgePulseCount,
      isCelebrating,
      burstEnergy: isCelebrating ? 2.2 : boost,
      lastPulseCount: forgePulseCount,
    };
  }, [
    currentFlip,
    currentBalance,
    targetBalance,
    lockedSteps,
    activeStageStep,
    salesCount,
    forgePulseCount,
    isCelebrating,
  ]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    // 1. Detect software WebGL (SwiftShader / llvmpipe)
    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(260, container.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060608, 0.08);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 7.25);
    camera.lookAt(0, 0, 0);

    // 2. Mandatory Studio Environment Reflection (RoomEnvironment + PMREMGenerator)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // 3. Balanced 3-Point Warm Gold / Cool Obsidian Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xf7f4eb, 0x090910, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffd06b, 2.6);
    keyLight.position.set(4, 6, 5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xea580c, 1.8);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const corePointLight = new THREE.PointLight(0xf5b942, 2.4, 12, 2);
    corePointLight.position.set(0, 0.4, 1.8);
    scene.add(corePointLight);

    // 4. Procedural Brushed Gold & Carved Obsidian Bump Texture
    const createBrushedBumpTexture = () => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#808080';
        ctx.fillRect(0, 0, 128, 128);
        for (let y = 0; y < 128; y += 2) {
          const shade = 110 + Math.floor(Math.random() * 35);
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
          ctx.fillRect(0, y, 128, 1);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return tex;
    };

    const brushedBump = createBrushedBumpTexture();

    // Materials Library (Varied roughness & metalness >= 0.25 difference)
    const obsidianMat = new THREE.MeshPhysicalMaterial({
      color: 0x0c0c12,
      metalness: 0.25,
      roughness: 0.42,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
      bumpMap: brushedBump,
      bumpScale: 0.015,
    });

    const moltenGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf5b942,
      metalness: 0.96,
      roughness: 0.14,
      anisotropy: 0.75,
      clearcoat: 0.4,
      bumpMap: brushedBump,
      bumpScale: 0.008,
    });

    const burnishedBronzeMat = new THREE.MeshStandardMaterial({
      color: 0x8a6d2b,
      metalness: 0.85,
      roughness: 0.38,
    });

    // 5. Composite 10-Part Procedural Vault & Bullion Artifact (THREE.Group)
    const vaultGroup = new THREE.Group();
    scene.add(vaultGroup);

    // Part 1: Outer Carved Obsidian Octagonal/Cylindrical Chassis
    const outerChassisGeo = new THREE.CylinderGeometry(2.15, 2.28, 0.36, 32);
    const outerChassis = new THREE.Mesh(outerChassisGeo, obsidianMat);
    outerChassis.rotation.x = Math.PI / 2;
    vaultGroup.add(outerChassis);

    // Part 2: Outer Milled 24k Gold Bezel Ring
    const outerBezelGeo = new THREE.TorusGeometry(2.12, 0.09, 20, 64);
    const outerBezel = new THREE.Mesh(outerBezelGeo, moltenGoldMat);
    outerBezel.position.z = 0.16;
    vaultGroup.add(outerBezel);

    // Part 3: 12 Horological Bezel Claws / Indices around the Chapter Ring
    const indicesGroup = new THREE.Group();
    const indexGeo = new THREE.BoxGeometry(0.08, 0.22, 0.12);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const tickMesh = new THREE.Mesh(
        indexGeo,
        i % 3 === 0 ? moltenGoldMat : burnishedBronzeMat
      );
      tickMesh.position.set(
        Math.cos(angle) * 2.12,
        Math.sin(angle) * 2.12,
        0.19
      );
      tickMesh.rotation.z = angle + Math.PI / 2;
      indicesGroup.add(tickMesh);
    }
    vaultGroup.add(indicesGroup);

    // Part 4: Inner Counter-Rotating Horological Gear Ring
    const innerRingGeo = new THREE.TorusGeometry(1.48, 0.055, 16, 48);
    const innerRing = new THREE.Mesh(innerRingGeo, burnishedBronzeMat);
    innerRing.position.z = 0.2;
    vaultGroup.add(innerRing);

    // Part 5: 5 Milestone Tumbler Seals (Steps 1 to 5 arranged in a sacred pentagon)
    const sealMeshes: THREE.Mesh[] = [];
    const sealMaterials: THREE.MeshPhysicalMaterial[] = [];
    const sealGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.22, 24);
    const sealRingGeo = new THREE.TorusGeometry(0.26, 0.03, 12, 24);

    for (let i = 0; i < 5; i++) {
      const stepNum = i + 1;
      const angle = Math.PI / 2 - (i * (Math.PI * 2)) / 5;
      const radius = 1.48;

      const mat = new THREE.MeshPhysicalMaterial({
        color: lockedSteps[stepNum] ? 0xf5b942 : 0x1b1b26,
        metalness: lockedSteps[stepNum] ? 0.95 : 0.35,
        roughness: lockedSteps[stepNum] ? 0.15 : 0.5,
        emissive: lockedSteps[stepNum] ? 0x6b4400 : 0x000000,
        emissiveIntensity: lockedSteps[stepNum] ? 0.5 : 0,
        clearcoat: 0.8,
      });
      sealMaterials.push(mat);

      const sealMesh = new THREE.Mesh(sealGeo, mat);
      sealMesh.rotation.x = Math.PI / 2;
      sealMesh.position.set(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        lockedSteps[stepNum] ? 0.28 : 0.16
      );
      sealMesh.userData = { stepId: stepNum };

      const trimRing = new THREE.Mesh(sealRingGeo, moltenGoldMat);
      trimRing.rotation.x = Math.PI / 2;
      trimRing.position.y = 0.1;
      sealMesh.add(trimRing);

      vaultGroup.add(sealMesh);
      sealMeshes.push(sealMesh);
    }

    // Part 6: Central Revolving 24k Bullion Sovereign Core (Multi-part Group)
    const bullionCoreGroup = new THREE.Group();
    bullionCoreGroup.position.z = 0.24;
    vaultGroup.add(bullionCoreGroup);

    const coinDiscGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.16, 48);
    const coinDisc = new THREE.Mesh(coinDiscGeo, moltenGoldMat);
    coinDisc.rotation.x = Math.PI / 2;
    bullionCoreGroup.add(coinDisc);

    const coinRimGeo = new THREE.TorusGeometry(0.92, 0.06, 16, 48);
    const coinRim = new THREE.Mesh(coinRimGeo, burnishedBronzeMat);
    bullionCoreGroup.add(coinRim);

    const innerObsidianInlayGeo = new THREE.CylinderGeometry(0.68, 0.68, 0.17, 6);
    const innerObsidianInlay = new THREE.Mesh(innerObsidianInlayGeo, obsidianMat);
    innerObsidianInlay.rotation.x = Math.PI / 2;
    bullionCoreGroup.add(innerObsidianInlay);

    const centerGemGeo = new THREE.OctahedronGeometry(0.32, 0);
    const centerGemMat = new THREE.MeshPhysicalMaterial({
      color: 0xffc845,
      metalness: 0.9,
      roughness: 0.08,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      clearcoat: 1.0,
    });
    const centerGem = new THREE.Mesh(centerGemGeo, centerGemMat);
    centerGem.position.z = 0.12;
    bullionCoreGroup.add(centerGem);

    // Part 7: Ground Contact Shadow Disc
    const shadowPlaneGeo = new THREE.CircleGeometry(2.6, 32);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -2.35, -0.5);
    scene.add(shadowPlane);

    // Part 8: InstancedMesh of 42 Molten Gold Bullion Shards / Embers
    const particleCount = 42;
    const shardGeo = new THREE.OctahedronGeometry(0.065, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xf5b942,
      metalness: 0.95,
      roughness: 0.15,
      emissive: 0x9a5b13,
      emissiveIntensity: 0.4,
    });
    const instancedShards = new THREE.InstancedMesh(shardGeo, shardMat, particleCount);
    instancedShards.frustumCulled = false;

    const particleData = Array.from({ length: particleCount }, (_, i) => {
      const baseAngle = (i / particleCount) * Math.PI * 2;
      const baseRadius = 2.45 + (i % 4) * 0.22;
      const speed = 0.25 + (i % 5) * 0.08;
      const zOffset = ((i % 7) - 3) * 0.12;
      const scale = 0.65 + (i % 4) * 0.25;
      return { baseAngle, baseRadius, speed, zOffset, scale };
    });

    for (let i = 0; i < particleCount; i++) {
      instancedShards.setColorAt(i, i % 3 === 0 ? _colorEmber : _colorGold);
    }
    if (instancedShards.instanceColor) {
      instancedShards.instanceColor.needsUpdate = true;
    }
    scene.add(instancedShards);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting for clicking 3D Milestone Seals or Central Bullion Coin
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      stateRef.current.pointerX = nx;
      stateRef.current.pointerY = ny;
    };

    const handlePointerDown = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects([...sealMeshes, coinDisc, centerGem], false);
      if (hits.length > 0) {
        soundEngine.playMechanicalClick();
        stateRef.current.burstEnergy = Math.max(stateRef.current.burstEnergy, 0.95);
        const hitObj = hits[0].object;
        if (hitObj.userData?.stepId && onSelectStepFrom3D) {
          onSelectStepFrom3D(hitObj.userData.stepId as 1 | 2 | 3 | 4 | 5);
        }
      }
    };

    const domElem = renderer.domElement;
    domElem.addEventListener('pointermove', handlePointerMove, { passive: true });
    domElem.addEventListener('pointerdown', handlePointerDown);

    // Resize listener
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(260, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // 6. Frame-Paced Render Loop (GPU rAF vs Software WebGL afterDraw)
    let frameId = 0;
    let isDisposed = false;
    const startTimeMs = performance.now();
    let lastTimeMs = startTimeMs;

    function afterDraw(cb: () => void) {
      if (isDisposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    function tick() {
      if (isDisposed) return;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - lastTimeMs) / 1000, 0.1);
      lastTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;
      const st = stateRef.current;

      // Decay burst energy smoothly
      st.burstEnergy = THREE.MathUtils.damp(
        st.burstEnergy,
        st.isCelebrating ? 1.8 : 0,
        2.5,
        dt
      );

      // Smoothly tilt vault toward pointer + subtle breathing
      const targetRotY = st.pointerX * 0.28 + Math.sin(elapsed * 0.5) * 0.12;
      const targetRotX = -st.pointerY * 0.22 + Math.cos(elapsed * 0.4) * 0.08;
      vaultGroup.rotation.y = THREE.MathUtils.damp(vaultGroup.rotation.y, targetRotY, 4, dt);
      vaultGroup.rotation.x = THREE.MathUtils.damp(vaultGroup.rotation.x, targetRotX, 4, dt);

      // Spin horological rings & central bullion core
      const spinMultiplier = 1 + st.burstEnergy * 4.5;
      indicesGroup.rotation.z += dt * 0.12 * spinMultiplier;
      innerRing.rotation.z -= dt * 0.25 * spinMultiplier;
      bullionCoreGroup.rotation.z += dt * 0.35 * spinMultiplier;
      centerGem.rotation.y += dt * 1.4 * spinMultiplier;
      centerGem.rotation.x += dt * 0.9 * spinMultiplier;

      // Update the 5 Milestone Seal cylinders based on lockedSteps & activeStageStep
      for (let i = 0; i < 5; i++) {
        const stepId = i + 1;
        const isLocked = !!st.lockedSteps[stepId];
        const isFocused = st.activeStageStep === stepId;
        const mesh = sealMeshes[i];
        const mat = sealMaterials[i];

        const targetZ = isLocked ? 0.3 : isFocused ? 0.23 : 0.15;
        mesh.position.z = THREE.MathUtils.damp(mesh.position.z, targetZ, 6, dt);
        mesh.rotation.y += dt * (isLocked ? 0.8 : isFocused ? 1.5 : 0.15);

        mat.color.lerp(isLocked ? _colorGold : isFocused ? _colorEmber : _colorOnyx, 0.12);
        mat.metalness = THREE.MathUtils.damp(mat.metalness, isLocked ? 0.95 : 0.4, 5, dt);
        mat.roughness = THREE.MathUtils.damp(mat.roughness, isLocked ? 0.14 : 0.45, 5, dt);
        mat.emissiveIntensity = THREE.MathUtils.damp(
          mat.emissiveIntensity,
          isLocked ? 0.55 + st.burstEnergy * 0.4 : isFocused ? 0.35 : 0,
          5,
          dt
        );
      }

      // Update 42 Instanced Gold Shards
      for (let i = 0; i < particleCount; i++) {
        const p = particleData[i];
        const angle = p.baseAngle + elapsed * p.speed * (1 + st.burstEnergy * 1.6);
        const radialExpand = p.baseRadius + st.burstEnergy * (0.45 + (i % 5) * 0.18);
        const x = Math.cos(angle) * radialExpand;
        const y = Math.sin(angle) * radialExpand;
        const z = p.zOffset + Math.sin(elapsed * 2 + i) * (0.15 + st.burstEnergy * 0.3);

        _dummy.position.set(x, y, z);
        _dummy.rotation.set(elapsed * 1.2 + i, elapsed * 1.6 + i, 0);
        const s = p.scale * (1 + st.burstEnergy * 0.35);
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        instancedShards.setMatrixAt(i, _dummy.matrix);
      }
      instancedShards.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      isDisposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      domElem.removeEventListener('pointermove', handlePointerMove);
      domElem.removeEventListener('pointerdown', handlePointerDown);
      renderer.dispose();
    };
  }, []);

  const lockedCount = Object.values(lockedSteps).filter(Boolean).length;

  return (
    <div
      data-testid="aurum-vault-3d-container"
      data-flip={currentFlip}
      data-locked-seals={lockedCount}
      className="relative w-full h-full min-h-[320px] sm:min-h-[380px] rounded-2xl vault-obsidian-surface overflow-hidden flex flex-col justify-between select-none"
    >
      {/* Dedicated WebGL Mount Container (No sibling backdrop-filter over canvas) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Top Overlay: Horological Telemetry Readout */}
      <div className="relative z-10 p-3.5 flex items-start justify-between gap-2 pointer-events-none">
        <div className="bg-[#060608]/92 border border-[#D4AF37]/30 px-3 py-1.5 rounded-xl">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37]">
            Aurum Bullion Core · Flip #{currentFlip}
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#F7F4EB] font-display tracking-tight tabular-nums">
            ${currentBalance.toFixed(2)} → ${targetBalance.toFixed(2)}
          </h3>
        </div>

        <div className="bg-[#060608]/92 border border-[#D4AF37]/30 px-3 py-1.5 rounded-xl text-right font-mono">
          <div className="text-[10px] text-[#A39E93]">VAULT SEALS FORGED</div>
          <div className="text-xs sm:text-sm font-bold text-[#F5B942] tabular-nums">
            {lockedCount} / 5 SEALS LOCKED
          </div>
        </div>
      </div>

      {/* Bottom Interactive Seal Selector Bar */}
      <div className="relative z-10 p-3.5 bg-[#08080C]/90 border-t border-[#D4AF37]/20 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] font-mono text-[#A39E93]">
          Click any 3D Seal or select stage:
        </div>
        <div className="flex items-center gap-1.5">
          {([1, 2, 3, 4, 5] as const).map((stepNum) => {
            const isLocked = !!lockedSteps[stepNum];
            const isCurrent = activeStageStep === stepNum;
            return (
              <button
                key={stepNum}
                type="button"
                onClick={() => {
                  soundEngine.playMechanicalClick();
                  if (onSelectStepFrom3D) onSelectStepFrom3D(stepNum);
                }}
                aria-label={`Inspect Vault Seal Step ${stepNum}`}
                className={`px-2.5 py-1 rounded-lg font-mono text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? 'vault-gold-bezel font-bold'
                    : isLocked
                    ? 'bg-[#1A160B] text-[#F5B942] border border-[#D4AF37]/50'
                    : 'bg-[#111118] text-[#A39E93] border border-white/10 hover:text-[#F7F4EB]'
                }`}
              >
                S{stepNum} {isLocked ? '✓' : ''}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
