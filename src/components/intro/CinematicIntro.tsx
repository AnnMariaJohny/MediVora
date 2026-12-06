import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowRight, SkipForward } from 'lucide-react';

interface CinematicIntroProps {
  onComplete: () => void;
}

type Phase = 'float' | 'crack' | 'burst' | 'streams' | 'exit';

function createGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(125, 211, 252, 0.9)');
  grad.addColorStop(0.65, 'rgba(14, 165, 233, 0.3)');
  grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({ onComplete }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('float');
  const phaseRef = useRef<Phase>('float');

  const updatePhase = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  useEffect(() => {
    const t1 = setTimeout(() => updatePhase('crack'), 1150);
    const t2 = setTimeout(() => updatePhase('burst'), 1950);
    const t3 = setTimeout(() => updatePhase('streams'), 3900);
    const t4 = setTimeout(() => updatePhase('exit'), 4900);
    const t5 = setTimeout(() => onComplete(), 5450);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(t5);
    };
  }, [onComplete]);

  // Real-time 3D WebGL Scene (Three.js)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.set(0, 0.25, 6.8);

    // Studio 3-Point + Rim Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 1.3);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.0);
    rimLight.position.set(-5, -3, -4);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0x0ea5e9, 1.8, 18);
    fillLight.position.set(-3, 2, 4);
    scene.add(fillLight);

    const coreLight = new THREE.PointLight(0x7dd3fc, 0, 12);
    coreLight.position.set(0, 0, 0.5);
    scene.add(coreLight);

    // 3D Capsule Assembly
    const capsuleGroup = new THREE.Group();
    capsuleGroup.rotation.z = -0.64; // ~ -37 deg signature tilt
    capsuleGroup.rotation.x = 0.18;
    scene.add(capsuleGroup);

    const radius = 0.72;
    const halfLen = 0.88;

    // Lower Half: Glossy Royal/Sky Blue PBR Material
    const blueGroup = new THREE.Group();
    const blueMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0284C7'),
      emissive: new THREE.Color('#0369A1'),
      emissiveIntensity: 0.15,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.95,
    });

    const cylGeo = new THREE.CylinderGeometry(radius, radius, halfLen, 48, 1, false);
    const domeGeo = new THREE.SphereGeometry(
      radius,
      48,
      24,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2
    );

    const lowerCyl = new THREE.Mesh(cylGeo, blueMat);
    lowerCyl.position.y = -halfLen / 2;
    const lowerDome = new THREE.Mesh(domeGeo, blueMat);
    lowerDome.rotation.x = Math.PI;
    lowerDome.position.y = -halfLen;
    blueGroup.add(lowerCyl, lowerDome);
    capsuleGroup.add(blueGroup);

    // Upper Half: Realistic Crystal-Clear Frosted Glass + Internal 3D Granules
    const glassGroup = new THREE.Group();
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E0F2FE'),
      transparent: true,
      opacity: 0.44,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const upperCyl = new THREE.Mesh(cylGeo, glassMat);
    upperCyl.position.y = halfLen / 2;
    const upperDome = new THREE.Mesh(domeGeo, glassMat);
    upperDome.position.y = halfLen;

    // Rim highlight ring on glass mouth
    const rimGeo = new THREE.TorusGeometry(radius * 0.98, 0.025, 16, 48);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
    });
    const rimRing = new THREE.Mesh(rimGeo, rimMat);
    rimRing.rotation.x = Math.PI / 2;

    glassGroup.add(upperCyl, upperDome, rimRing);

    // 18 3D micro-granules floating inside the transparent glass chamber
    const granuleGeo = new THREE.SphereGeometry(0.065, 14, 14);
    const granuleMatBlue = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const granuleMatWhite = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.35,
      roughness: 0.15,
    });
    for (let i = 0; i < 18; i++) {
      const g = new THREE.Mesh(
        granuleGeo,
        i % 2 === 0 ? granuleMatBlue : granuleMatWhite
      );
      const angle = (i / 18) * Math.PI * 2;
      const r = 0.18 + (i % 3) * 0.14;
      g.position.set(
        Math.cos(angle) * r,
        0.18 + (i / 18) * (halfLen * 1.15),
        Math.sin(angle) * r
      );
      glassGroup.add(g);
    }

    capsuleGroup.add(glassGroup);

    // Glowing Energy Core at Seam (flares during crack/burst)
    const coreGeo = new THREE.SphereGeometry(0.32, 24, 24);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0,
    });
    const energyCore = new THREE.Mesh(coreGeo, coreMat);
    capsuleGroup.add(energyCore);

    // Pedestal Orbital Ring
    const orbitGeo = new THREE.TorusGeometry(2.35, 0.014, 16, 96);
    const orbitMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.35,
    });
    const orbitRing = new THREE.Mesh(orbitGeo, orbitMat);
    orbitRing.rotation.x = Math.PI / 2.35;
    orbitRing.position.y = -1.55;
    scene.add(orbitRing);

    // 3D Ambient + Burst Particle Field
    const glowTex = createGlowTexture();
    const totalParticles = 320;
    const pPositions = new Float32Array(totalParticles * 3);
    const pVelocities: { vx: number; vy: number; vz: number; burst: boolean }[] = [];

    for (let i = 0; i < totalParticles; i++) {
      const isBurst = i >= 160;
      if (isBurst) {
        pPositions[i * 3] = 0;
        pPositions[i * 3 + 1] = 0;
        pPositions[i * 3 + 2] = 0;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const speed = 0.045 + Math.random() * 0.11;
        pVelocities.push({
          vx: Math.sin(phi) * Math.cos(theta) * speed,
          vy: Math.sin(phi) * Math.sin(theta) * speed,
          vz: Math.cos(phi) * speed,
          burst: true,
        });
      } else {
        pPositions[i * 3] = (Math.random() - 0.5) * 11;
        pPositions[i * 3 + 1] = (Math.random() - 0.5) * 7;
        pPositions[i * 3 + 2] = (Math.random() - 0.5) * 5 - 1;
        pVelocities.push({
          vx: (Math.random() - 0.5) * 0.006,
          vy: 0.003 + Math.random() * 0.006,
          vz: (Math.random() - 0.5) * 0.004,
          burst: false,
        });
      }
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.18,
      map: glowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const particlePoints = new THREE.Points(pGeo, pMat);
    scene.add(particlePoints);

    // 3D Crystal Burst Shards
    const shardGroup = new THREE.Group();
    const shardGeo = new THREE.OctahedronGeometry(0.08, 0);
    const shardMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0,
    });
    const shards: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(shardGeo, shardMat);
      const angle = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.5) * Math.PI;
      const spd = 0.05 + Math.random() * 0.08;
      m.scale.setScalar(0.6 + Math.random() * 1.1);
      shardGroup.add(m);
      shards.push({
        mesh: m,
        vx: Math.cos(angle) * Math.cos(elev) * spd,
        vy: Math.sin(elev) * spd,
        vz: Math.sin(angle) * Math.cos(elev) * spd,
      });
    }
    scene.add(shardGroup);

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const curPhase = phaseRef.current;

      // Smooth 3D rotation & levitation
      if (curPhase === 'float') {
        capsuleGroup.position.y = Math.sin(t * 1.8) * 0.14;
        capsuleGroup.rotation.y = t * 0.65;
      } else if (curPhase === 'crack') {
        capsuleGroup.position.y = Math.sin(t * 1.8) * 0.12;
        capsuleGroup.position.x = Math.sin(t * 36) * 0.035;
        capsuleGroup.rotation.y += 0.018;
        coreMat.opacity = Math.min(0.9, coreMat.opacity + 0.045);
        energyCore.scale.setScalar(1 + Math.sin(t * 20) * 0.15);
        coreLight.intensity = 4.5;
      } else {
        // Burst, streams, exit: halves physically fly apart in 3D
        capsuleGroup.position.x = 0;
        blueGroup.position.y -= 0.065;
        blueGroup.position.x -= 0.028;
        blueGroup.rotation.z -= 0.025;
        blueGroup.rotation.x += 0.015;

        glassGroup.position.y += 0.065;
        glassGroup.position.x += 0.028;
        glassGroup.rotation.z += 0.025;
        glassGroup.rotation.x -= 0.015;

        blueMat.opacity = Math.max(0, (blueMat.opacity ?? 1) - 0.012);
        blueMat.transparent = true;
        glassMat.opacity = Math.max(0, glassMat.opacity - 0.01);
        coreMat.opacity = Math.max(0, coreMat.opacity - 0.03);
        coreLight.intensity = Math.max(0, coreLight.intensity - 0.08);
        orbitMat.opacity = Math.max(0, orbitMat.opacity - 0.012);

        shardMat.opacity = Math.max(0, curPhase === 'burst' ? 0.85 : shardMat.opacity - 0.02);
        for (const s of shards) {
          s.mesh.position.x += s.vx;
          s.mesh.position.y += s.vy;
          s.mesh.position.z += s.vz;
          s.mesh.rotation.x += 0.08;
          s.mesh.rotation.y += 0.06;
        }
      }

      orbitRing.rotation.z = t * 0.35;

      // Update 3D particles
      const posAttr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      const isBursting = curPhase === 'burst' || curPhase === 'streams' || curPhase === 'exit';
      for (let i = 0; i < totalParticles; i++) {
        const pv = pVelocities[i];
        if (pv.burst) {
          if (isBursting) {
            posAttr.array[i * 3] += pv.vx;
            posAttr.array[i * 3 + 1] += pv.vy;
            posAttr.array[i * 3 + 2] += pv.vz;
            pv.vx *= 0.985;
            pv.vy *= 0.985;
            pv.vz *= 0.985;
          }
        } else {
          posAttr.array[i * 3] += pv.vx;
          posAttr.array[i * 3 + 1] += pv.vy;
          posAttr.array[i * 3 + 2] += pv.vz;
          if (posAttr.array[i * 3 + 1] > 4) posAttr.array[i * 3 + 1] = -4;
        }
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      cylGeo.dispose();
      domeGeo.dispose();
      rimGeo.dispose();
      granuleGeo.dispose();
      coreGeo.dispose();
      orbitGeo.dispose();
      pGeo.dispose();
      shardGeo.dispose();
      glowTex.dispose();
      blueMat.dispose();
      glassMat.dispose();
      rimMat.dispose();
      granuleMatBlue.dispose();
      granuleMatWhite.dispose();
      coreMat.dispose();
      orbitMat.dispose();
      pMat.dispose();
      shardMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const isBursted = phase === 'burst' || phase === 'streams' || phase === 'exit';

  return (
    <div
      className={`fixed inset-0 z-50 h-screen w-screen overflow-hidden flex flex-col items-center justify-center transition-all duration-700 select-none ${
        phase === 'exit' ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #EFF6FF 48%, #DBEAFE 100%)',
      }}
    >
      {/* Real-Time 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 pointer-events-none" />

      {/* Skip Intro Button */}
      <button
        onClick={onComplete}
        className="absolute top-5 right-6 z-20 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/85 hover:bg-white border border-sky-200 text-xs font-semibold text-slate-700 hover:text-sky-700 shadow-sm backdrop-blur-md transition-all"
      >
        Skip Intro
        <SkipForward className="w-3.5 h-3.5" />
      </button>

      {/* Title Reveal: MediVora */}
      {isBursted && (
        <div className="relative z-10 flex flex-col items-center justify-center text-center px-4 animate-title-reveal">
          <h1 className="text-5xl sm:text-7xl font-black tracking-tight text-slate-900 drop-shadow-[0_4px_24px_rgba(14,165,233,0.18)]">
            Medi<span className="text-sky-600">Vora</span>
          </h1>
          <p className="mt-2.5 text-sm sm:text-lg font-medium tracking-wide text-slate-600">
            AI-Powered Healthcare Supply Intelligence
          </p>
          <button
            onClick={onComplete}
            className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white text-xs font-bold shadow-lg shadow-sky-500/25 transition-all"
          >
            Enter Platform <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
