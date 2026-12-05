import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { CouplingResult, FodType } from '../../types/wpt';

export interface RxPose {
  x: number;
  y: number;
  thetaRad: number;
}

export interface FluxLinesProps {
  coupling: CouplingResult;
  powered: boolean;
  vdcSupply: number;
  zMm: number;
  fodType: FodType;
  irMode: boolean;
  rxPoseRef: React.MutableRefObject<RxPose>;
}

interface LoopSpec {
  phi: number;
  rBore: number;
  rReturn: number;
}

// Ordered symmetrically so low-k subsets remain balanced around the coil axis
const LOOP_SPECS: readonly LoopSpec[] = [
  { phi: 0, rBore: 0.65, rReturn: 2.75 },
  { phi: Math.PI, rBore: 0.65, rReturn: 2.75 },
  { phi: Math.PI * 0.5, rBore: 0.65, rReturn: 2.75 },
  { phi: Math.PI * 1.5, rBore: 0.65, rReturn: 2.75 },

  { phi: Math.PI * 0.25, rBore: 1.15, rReturn: 3.15 },
  { phi: Math.PI * 1.25, rBore: 1.15, rReturn: 3.15 },
  { phi: Math.PI * 0.75, rBore: 1.15, rReturn: 3.15 },
  { phi: Math.PI * 1.75, rBore: 1.15, rReturn: 3.15 },

  { phi: 0, rBore: 1.45, rReturn: 3.4 },
  { phi: Math.PI, rBore: 1.45, rReturn: 3.4 },
  { phi: Math.PI * 0.5, rBore: 1.45, rReturn: 3.4 },
  { phi: Math.PI * 1.5, rBore: 1.45, rReturn: 3.4 },
];

const TOTAL_LOOPS = LOOP_SPECS.length;
const CURVE_SAMPLES = 56;
const PULSES_PER_LOOP = 4;
const TOTAL_PULSES = TOTAL_LOOPS * PULSES_PER_LOOP;

const EDDY_RADII = [0.85, 1.45, 2.05];
const EDDY_PARTICLES_PER_RING = 8;
const TOTAL_EDDY_PARTICLES = EDDY_RADII.length * EDDY_PARTICLES_PER_RING;

export const FluxLines: React.FC<FluxLinesProps> = ({
  coupling,
  powered,
  vdcSupply,
  zMm,
  fodType,
  irMode,
  rxPoseRef,
}) => {
  const isActive = powered && vdcSupply > 0;
  const kEff = coupling.kEffective;

  // Visible line count scales directly with kEffective
  const activeLoopCount = useMemo(() => {
    if (!isActive) return 0;
    const normalized = THREE.MathUtils.clamp(kEff / 0.55, 0, 1);
    return Math.max(2, Math.min(TOTAL_LOOPS, Math.round(2 + normalized * (TOTAL_LOOPS - 2))));
  }, [isActive, kEff]);

  const fluxOpacity = useMemo(() => {
    if (!isActive) return 0;
    return 0.16 + 0.74 * THREE.MathUtils.clamp(kEff / 0.55, 0, 1);
  }, [isActive, kEff]);

  const loopObjects = useMemo(() => {
    return LOOP_SPECS.map(() => {
      const controlPoints = Array.from({ length: 6 }, () => new THREE.Vector3());
      const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'centripetal', 0.45);
      const positions = new Float32Array((CURVE_SAMPLES + 1) * 3);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

      const material = new THREE.LineBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const line = new THREE.Line(geometry, material);
      line.frustumCulled = false;

      return { controlPoints, curve, positions, geometry, material, line };
    });
  }, []);

  const pulseGeometry = useMemo(() => new THREE.SphereGeometry(0.055, 10, 10), []);
  const pulseMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  // Eddy-current geometries & materials (shown on aluminum or copper FOD)
  const eddyGroupRef = useRef<THREE.Group>(null);
  const eddyRingGeometries = useMemo(
    () => EDDY_RADII.map((r) => new THREE.TorusGeometry(r, 0.022, 8, 56)),
    []
  );
  const eddyRingMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fb923c',
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );
  const eddySparkGeometry = useMemo(() => new THREE.SphereGeometry(0.048, 8, 8), []);
  const eddySparkMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  const pulseMeshRef = useRef<THREE.InstancedMesh>(null);
  const eddySparkMeshRef = useRef<THREE.InstancedMesh>(null);
  const phaseRef = useRef(0);
  const eddyPhaseRef = useRef(0);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempVec = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    return () => {
      loopObjects.forEach(({ geometry, material }) => {
        geometry.dispose();
        material.dispose();
      });
      pulseGeometry.dispose();
      pulseMaterial.dispose();
      eddyRingGeometries.forEach((g) => g.dispose());
      eddyRingMaterial.dispose();
      eddySparkGeometry.dispose();
      eddySparkMaterial.dispose();
    };
  }, [
    loopObjects,
    pulseGeometry,
    pulseMaterial,
    eddyRingGeometries,
    eddyRingMaterial,
    eddySparkGeometry,
    eddySparkMaterial,
  ]);

  const showEddy = isActive && (fodType === 'aluminum' || fodType === 'copper');

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const { x: rxX, y: rxY, thetaRad: rxTheta } = rxPoseRef.current;
    const cosT = Math.cos(rxTheta);
    const sinT = Math.sin(rxTheta);

    const kNorm = THREE.MathUtils.clamp(kEff / 0.55, 0, 1);
    const vNorm = THREE.MathUtils.clamp(vdcSupply / 12, 0.25, 1.5);
    const pulseSpeed = (0.28 + 0.52 * kNorm) * vNorm;
    if (isActive) {
      phaseRef.current = (phaseRef.current + dt * pulseSpeed) % 1;
      eddyPhaseRef.current = (eddyPhaseRef.current + dt * (1.2 + 0.8 * vNorm)) % (Math.PI * 2);
    }

    const lineColor = irMode ? '#38bdf8' : '#22d3ee';
    const pulseColor = irMode ? '#bae6fd' : '#67e8f9';
    pulseMaterial.color.set(pulseColor);
    pulseMaterial.opacity = isActive ? Math.min(0.95, 0.35 + 0.65 * kNorm) : 0;

    // Update each magnetic flux loop curve and instanced pulses
    const pulseMesh = pulseMeshRef.current;
    for (let i = 0; i < TOTAL_LOOPS; i++) {
      const obj = loopObjects[i];
      const spec = LOOP_SPECS[i];
      const visible = isActive && i < activeLoopCount;
      obj.line.visible = visible;

      if (visible) {
        const ca = Math.cos(spec.phi);
        const sa = Math.sin(spec.phi);
        const rB = spec.rBore;
        const rRet = spec.rReturn;

        // Coupling-dependent capture flare into Rx aperture
        const rxScale = 1.0 + (1.0 - kNorm) * 0.35;
        const lx2 = rB * rxScale * ca;
        const ly2 = 0.04;
        const lz2 = rB * rxScale * sa;

        const lx3 = rRet * 0.66 * ca;
        const ly3 = 0.62;
        const lz3 = rRet * 0.66 * sa;

        const pts = obj.controlPoints;
        // p0: Tx bore
        pts[0].set(rB * ca, 0, rB * sa);
        // p1: mid-gap
        pts[1].set(rxX * 0.45 + rB * 1.08 * ca, rxY * 0.48, rB * 1.08 * sa);
        // p2: Rx bore (rotated into world space)
        pts[2].set(rxX + lx2 * cosT - ly2 * sinT, rxY + lx2 * sinT + ly2 * cosT, lz2);
        // p3: above Rx
        pts[3].set(rxX + lx3 * cosT - ly3 * sinT, rxY + lx3 * sinT + ly3 * cosT, lz3);
        // p4: outer return arc
        pts[4].set(rxX * 0.5 + rRet * ca, rxY * 0.5, rRet * sa);
        // p5: below Tx
        pts[5].set(rRet * 0.66 * ca, -0.45, rRet * 0.66 * sa);

        const attr = obj.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let s = 0; s <= CURVE_SAMPLES; s++) {
          const u = s / CURVE_SAMPLES;
          obj.curve.getPoint(u, tempVec);
          const idx = s * 3;
          obj.positions[idx] = tempVec.x;
          obj.positions[idx + 1] = tempVec.y;
          obj.positions[idx + 2] = tempVec.z;
        }
        attr.needsUpdate = true;

        obj.material.color.set(lineColor);
        obj.material.opacity = fluxOpacity * (i < 4 ? 1.0 : 0.85);
      }

      if (pulseMesh) {
        for (let p = 0; p < PULSES_PER_LOOP; p++) {
          const instanceId = i * PULSES_PER_LOOP + p;
          if (!visible) {
            dummy.position.set(0, -100, 0);
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            pulseMesh.setMatrixAt(instanceId, dummy.matrix);
          } else {
            const u = (phaseRef.current + p / PULSES_PER_LOOP + i * 0.083) % 1;
            obj.curve.getPoint(u, tempVec);
            dummy.position.copy(tempVec);
            const pulseScale = 0.65 + 0.55 * kNorm;
            dummy.scale.setScalar(pulseScale);
            dummy.updateMatrix();
            pulseMesh.setMatrixAt(instanceId, dummy.matrix);
          }
        }
      }
    }

    if (pulseMesh) {
      pulseMesh.instanceMatrix.needsUpdate = true;
    }

    // Update eddy-current swirl rings and particles on Al / Cu FOD plate
    if (eddyGroupRef.current) {
      eddyGroupRef.current.visible = showEddy;
      if (showEddy) {
        const yFod = (zMm + 4.0) / 20;
        eddyGroupRef.current.position.set(0, yFod + 0.056, 0);
        const pulseGlow = 0.68 + 0.25 * Math.sin(eddyPhaseRef.current * 2);
        eddyRingMaterial.color.set(fodType === 'copper' ? '#fb7185' : '#fb923c');
        eddyRingMaterial.opacity = pulseGlow * (0.6 + 0.4 * Math.min(1, vNorm));
      }
    }

    const eddyMesh = eddySparkMeshRef.current;
    if (eddyMesh) {
      for (let rIdx = 0; rIdx < EDDY_RADII.length; rIdx++) {
        const radius = EDDY_RADII[rIdx];
        // Alternate visual swirl speed slightly by radius
        const dir = rIdx % 2 === 0 ? 1 : -1;
        for (let k = 0; k < EDDY_PARTICLES_PER_RING; k++) {
          const idx = rIdx * EDDY_PARTICLES_PER_RING + k;
          if (!showEddy) {
            dummy.position.set(0, -100, 0);
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            eddyMesh.setMatrixAt(idx, dummy.matrix);
          } else {
            const angle =
              dir * eddyPhaseRef.current * (1 + rIdx * 0.22) +
              (k / EDDY_PARTICLES_PER_RING) * Math.PI * 2;
            dummy.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
            dummy.scale.setScalar(0.85 + 0.25 * Math.sin(angle * 2));
            dummy.updateMatrix();
            eddyMesh.setMatrixAt(idx, dummy.matrix);
          }
        }
      }
      eddyMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Magnetic flux lines */}
      {loopObjects.map((obj, idx) => (
        <primitive key={idx} object={obj.line} />
      ))}

      {/* Glowing flux pulse particles */}
      <instancedMesh
        ref={pulseMeshRef}
        args={[pulseGeometry, pulseMaterial, TOTAL_PULSES]}
        frustumCulled={false}
      />

      {/* Glowing eddy-current swirl rings on Al / Cu FOD plates */}
      <group ref={eddyGroupRef} visible={showEddy}>
        {eddyRingGeometries.map((geo, idx) => (
          <mesh
            key={idx}
            geometry={geo}
            material={eddyRingMaterial}
            rotation={[Math.PI / 2, 0, 0]}
          />
        ))}
        <instancedMesh
          ref={eddySparkMeshRef}
          args={[eddySparkGeometry, eddySparkMaterial, TOTAL_EDDY_PARTICLES]}
          frustumCulled={false}
        />
      </group>
    </group>
  );
};
