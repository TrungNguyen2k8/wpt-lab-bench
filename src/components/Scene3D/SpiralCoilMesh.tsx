import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createThermalMaterial } from './ThermalShader';

export interface SpiralCoilMeshProps {
  role: 'tx' | 'rx';
  ferriteEnabled: boolean;
  irMode: boolean;
  coilTempC: number;
  ferriteTempC: number;
  ambientTempC?: number;
  powered?: boolean;
}

const TURNS = 15;
const R_IN = 1.0; // 10 mm
const R_OUT = 2.5; // 25 mm (50 mm OD)
const WIRE_RADIUS = 0.04; // 0.8 mm OD braided Litz wire
const POINTS_PER_TURN = 28;

function buildArchimedeanCoilGeometry(): THREE.TubeGeometry {
  const totalPoints = TURNS * POINTS_PER_TURN;
  const maxTheta = TURNS * Math.PI * 2;
  const points: THREE.Vector3[] = [];

  for (let i = 0; i <= totalPoints; i++) {
    const t = i / totalPoints;
    const theta = t * maxTheta;
    const r = R_IN + (R_OUT - R_IN) * t;
    points.push(new THREE.Vector3(r * Math.cos(theta), 0, r * Math.sin(theta)));
  }

  // Smooth short outer lead stub for terminal connection
  const last = points[points.length - 1];
  points.push(new THREE.Vector3(last.x + 0.25, 0, last.z + 0.12));

  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.25);
  return new THREE.TubeGeometry(curve, totalPoints + 16, WIRE_RADIUS, 8, false);
}

export const SpiralCoilMesh: React.FC<SpiralCoilMeshProps> = ({
  role,
  ferriteEnabled,
  irMode,
  coilTempC,
  ferriteTempC,
  ambientTempC = 25,
  powered = false,
}) => {
  const dir = role === 'tx' ? -1 : 1;

  const coilGeometry = useMemo(() => buildArchimedeanCoilGeometry(), []);

  const coilPbrMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#d97742',
        metalness: 0.85,
        roughness: 0.28,
        emissive: '#7c2d12',
        emissiveIntensity: 0.0,
      }),
    []
  );

  const ferritePbrMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#22262e',
        metalness: 0.35,
        roughness: 0.58,
      }),
    []
  );

  const cuBackingPbrMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#c87544',
        metalness: 0.88,
        roughness: 0.26,
      }),
    []
  );

  const coilThermalMaterial = useMemo(
    () =>
      createThermalMaterial({
        initialTempC: coilTempC,
        ambientTempC,
        maxRadius: 2.55,
        falloff: 0.22,
      }),
    [] // uniforms updated smoothly in useFrame
  );

  const ferriteThermalMaterial = useMemo(
    () =>
      createThermalMaterial({
        initialTempC: ferriteTempC,
        ambientTempC,
        maxRadius: 3.6,
        falloff: 0.32,
      }),
    []
  );

  const currentCoilTemp = useRef(coilTempC);
  const currentFerriteTemp = useRef(ferriteTempC);

  useEffect(() => {
    return () => {
      coilGeometry.dispose();
      coilPbrMaterial.dispose();
      ferritePbrMaterial.dispose();
      cuBackingPbrMaterial.dispose();
      coilThermalMaterial.dispose();
      ferriteThermalMaterial.dispose();
    };
  }, [
    coilGeometry,
    coilPbrMaterial,
    ferritePbrMaterial,
    cuBackingPbrMaterial,
    coilThermalMaterial,
    ferriteThermalMaterial,
  ]);

  useFrame((_, delta) => {
    const alpha = 1 - Math.exp(-8 * Math.min(delta, 0.1));
    currentCoilTemp.current += (coilTempC - currentCoilTemp.current) * alpha;
    currentFerriteTemp.current += (ferriteTempC - currentFerriteTemp.current) * alpha;

    coilThermalMaterial.uniforms.uTempC.value = currentCoilTemp.current;
    coilThermalMaterial.uniforms.uAmbientC.value = ambientTempC;

    ferriteThermalMaterial.uniforms.uTempC.value = currentFerriteTemp.current;
    ferriteThermalMaterial.uniforms.uAmbientC.value = ambientTempC;

    // Subtle warm energization glint on copper when powered in standard view
    const targetEmissive = !irMode && powered ? 0.08 : 0.0;
    coilPbrMaterial.emissiveIntensity +=
      (targetEmissive - coilPbrMaterial.emissiveIntensity) * alpha;
  });

  // Ferrite sheet: 5.5 x 5.5 x 0.15 behind coil (dir = -1 below Tx, +1 above Rx)
  const ferriteY = dir * (0.06 + 0.075);
  // Cu EMI backing: 5.5 x 5.5 x 0.015 behind ferrite (+0.001 clearance prevents Z-fighting)
  const cuBackingY = dir * (0.06 + 0.15 + 0.0075 + 0.001);

  return (
    <group>
      {/* 15-turn Archimedean copper spiral */}
      <mesh
        geometry={coilGeometry}
        material={irMode ? coilThermalMaterial : coilPbrMaterial}
        castShadow
        receiveShadow
      />

      {/* Inner start solder pad / terminal cap */}
      <mesh position={[R_IN, 0, 0]} material={irMode ? coilThermalMaterial : coilPbrMaterial}>
        <sphereGeometry args={[0.055, 12, 12]} />
      </mesh>

      {/* Outer terminal lug */}
      <mesh position={[R_OUT + 0.25, 0, 0.12]} material={irMode ? coilThermalMaterial : coilPbrMaterial}>
        <cylinderGeometry args={[0.065, 0.065, 0.08, 12]} />
      </mesh>

      {/* Toggleable MnZn Ferrite + Cu EMI backing shield */}
      {ferriteEnabled && (
        <group>
          <mesh
            position={[0, ferriteY, 0]}
            material={irMode ? ferriteThermalMaterial : ferritePbrMaterial}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[5.5, 0.15, 5.5]} />
          </mesh>

          <mesh
            position={[0, cuBackingY, 0]}
            material={irMode ? ferriteThermalMaterial : cuBackingPbrMaterial}
            receiveShadow
          >
            <boxGeometry args={[5.5, 0.015, 5.5]} />
          </mesh>
        </group>
      )}
    </group>
  );
};
