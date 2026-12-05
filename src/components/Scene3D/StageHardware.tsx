import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ThermalSnapshot, WptParams } from '../../types/wpt';
import type { RxPose } from './FluxLines';
import { createThermalMaterial } from './ThermalShader';

export interface StageHardwareProps {
  params: WptParams;
  thermal: ThermalSnapshot;
  irMode: boolean;
  rxPoseRef: React.MutableRefObject<RxPose>;
  rxChildren?: React.ReactNode;
}

interface AcrylicBlockProps {
  size: [number, number, number];
  position?: [number, number, number];
  rotation?: [number, number, number];
  material: THREE.Material;
  edgeMaterial: THREE.LineBasicMaterial;
}

const AcrylicBlock: React.FC<AcrylicBlockProps> = ({
  size,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  material,
  edgeMaterial,
}) => {
  const [w, h, d] = size;
  const { boxGeo, edgesGeo } = useMemo(() => {
    const b = new THREE.BoxGeometry(w, h, d);
    const e = new THREE.EdgesGeometry(b);
    return { boxGeo: b, edgesGeo: e };
  }, [w, h, d]);

  useEffect(() => {
    return () => {
      boxGeo.dispose();
      edgesGeo.dispose();
    };
  }, [boxGeo, edgesGeo]);

  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={boxGeo} material={material} receiveShadow />
      <lineSegments geometry={edgesGeo} material={edgeMaterial} />
    </group>
  );
};

function buildMillimeterScaleGeometry(): THREE.BufferGeometry {
  const vertices: number[] = [];
  // Scale from 0 mm (y = 0) to 65 mm (y = 6.5 units)
  for (let mm = 0; mm <= 65; mm += 2) {
    const y = mm / 10;
    const isMajor = mm % 10 === 0;
    const isMedium = mm % 5 === 0;
    const tickWidth = isMajor ? 0.24 : isMedium ? 0.16 : 0.09;
    vertices.push(-tickWidth * 0.5, y, 0, tickWidth * 0.5, y, 0);
  }
  // Vertical spine line
  vertices.push(-0.12, 0, 0, -0.12, 6.5, 0);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return geo;
}

const LEADSCREW_THREAD_COUNT = 88;

export const StageHardware: React.FC<StageHardwareProps> = ({
  params,
  thermal,
  irMode,
  rxPoseRef,
  rxChildren,
}) => {
  const zBridgeRef = useRef<THREE.Group>(null);
  const dxCarriageRef = useRef<THREE.Group>(null);
  const rxGimbalRef = useRef<THREE.Group>(null);
  const fodGroupRef = useRef<THREE.Group>(null);
  const zKnobRef = useRef<THREE.Mesh>(null);
  const xKnobRef = useRef<THREE.Mesh>(null);
  const threadMeshRef = useRef<THREE.InstancedMesh>(null);

  // Shared materials (disposed on unmount)
  const materials = useMemo(() => {
    const smokedAcrylic = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.1,
      roughness: 0.18,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const clearAcrylic = new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      metalness: 0.08,
      roughness: 0.15,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const acrylicEdge = new THREE.LineBasicMaterial({
      color: '#64748b',
      transparent: true,
      opacity: 0.55,
    });
    const brushedAlum = new THREE.MeshStandardMaterial({
      color: '#b8c4d0',
      metalness: 0.86,
      roughness: 0.28,
    });
    const darkAnodized = new THREE.MeshStandardMaterial({
      color: '#334155',
      metalness: 0.72,
      roughness: 0.36,
    });
    const brass = new THREE.MeshStandardMaterial({
      color: '#d4a039',
      metalness: 0.88,
      roughness: 0.26,
    });
    const steelRod = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.92,
      roughness: 0.18,
    });
    const scaleTickMat = new THREE.LineBasicMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.85,
    });
    const pcbSubstrate = new THREE.MeshStandardMaterial({
      color: '#064e3b',
      metalness: 0.18,
      roughness: 0.55,
    });
    const pcbComponent = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.35,
      roughness: 0.45,
    });
    const copperTrace = new THREE.MeshStandardMaterial({
      color: '#d97742',
      metalness: 0.85,
      roughness: 0.28,
    });
    const fodAcrylic = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      metalness: 0.06,
      roughness: 0.12,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const fodAcrylicEdge = new THREE.LineBasicMaterial({
      color: '#7dd3fc',
      transparent: true,
      opacity: 0.75,
    });
    const fodAluminum = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.88,
      roughness: 0.26,
    });
    const fodCopper = new THREE.MeshStandardMaterial({
      color: '#d97742',
      metalness: 0.9,
      roughness: 0.22,
    });

    const mosfetThermal = createThermalMaterial({
      initialTempC: thermal.mosfetTempC,
      ambientTempC: thermal.ambientTempC,
      maxRadius: 0.95,
      falloff: 0.25,
      useRadial3D: true,
    });
    const fodThermal = createThermalMaterial({
      initialTempC: thermal.fodTempC,
      ambientTempC: thermal.ambientTempC,
      maxRadius: 3.5,
      falloff: 0.3,
    });

    return {
      smokedAcrylic,
      clearAcrylic,
      acrylicEdge,
      brushedAlum,
      darkAnodized,
      brass,
      steelRod,
      scaleTickMat,
      pcbSubstrate,
      pcbComponent,
      copperTrace,
      fodAcrylic,
      fodAcrylicEdge,
      fodAluminum,
      fodCopper,
      mosfetThermal,
      fodThermal,
    };
  }, []);

  const mmScaleGeo = useMemo(() => buildMillimeterScaleGeometry(), []);
  const threadRingGeo = useMemo(() => new THREE.TorusGeometry(0.115, 0.022, 6, 16), []);
  const fodEdgesGeo = useMemo(() => {
    const b = new THREE.BoxGeometry(5.0, 0.5, 5.0);
    const e = new THREE.EdgesGeometry(b);
    b.dispose();
    return e;
  }, []);

  // Populate instanced leadscrew thread rings once
  useEffect(() => {
    const mesh = threadMeshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < LEADSCREW_THREAD_COUNT; i++) {
      const y = -0.35 + i * 0.115;
      dummy.position.set(-3.85, y, -3.35);
      dummy.rotation.set(Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((mat) => mat.dispose());
      mmScaleGeo.dispose();
      threadRingGeo.dispose();
      fodEdgesGeo.dispose();
    };
  }, [materials, mmScaleGeo, threadRingGeo, fodEdgesGeo]);

  // Animated pose trackers
  const currentMosfetTemp = useRef(thermal.mosfetTempC);
  const currentFodTemp = useRef(thermal.fodTempC);
  const currentFodY = useRef((params.zMm + 4.0) / 20);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const alpha = 1 - Math.exp(-9 * dt);

    // Exact clearance-preserving physics coordinates (1 unit = 10 mm)
    const targetX = params.dxMm / 10;
    const targetY =
      (params.zMm + 4.0 + 25 * Math.sin(Math.abs((params.thetaDeg * Math.PI) / 180))) / 10;
    const targetThetaRad = (params.thetaDeg * Math.PI) / 180;
    const targetFodY = (params.zMm + 4.0) / 20;

    const pose = rxPoseRef.current;
    pose.x += (targetX - pose.x) * alpha;
    pose.y += (targetY - pose.y) * alpha;
    pose.thetaRad += (targetThetaRad - pose.thetaRad) * alpha;
    currentFodY.current += (targetFodY - currentFodY.current) * alpha;

    if (zBridgeRef.current) {
      zBridgeRef.current.position.y = pose.y;
    }
    if (dxCarriageRef.current) {
      dxCarriageRef.current.position.x = pose.x;
    }
    if (rxGimbalRef.current) {
      rxGimbalRef.current.rotation.z = pose.thetaRad;
    }
    if (fodGroupRef.current) {
      fodGroupRef.current.position.y = currentFodY.current;
    }
    if (zKnobRef.current) {
      zKnobRef.current.rotation.y = pose.y * 4.5;
    }
    if (xKnobRef.current) {
      xKnobRef.current.rotation.x = pose.x * 4.5;
    }

    // Smooth IR thermal shader uniform updates
    currentMosfetTemp.current += (thermal.mosfetTempC - currentMosfetTemp.current) * alpha;
    currentFodTemp.current += (thermal.fodTempC - currentFodTemp.current) * alpha;

    materials.mosfetThermal.uniforms.uTempC.value = currentMosfetTemp.current;
    materials.mosfetThermal.uniforms.uAmbientC.value = thermal.ambientTempC;

    materials.fodThermal.uniforms.uTempC.value = currentFodTemp.current;
    materials.fodThermal.uniforms.uAmbientC.value = thermal.ambientTempC;
  });

  const isPowerOn = params.powered && params.vdcSupply > 0;
  const fodThickness = params.fodType === 'acrylic' ? 0.5 : 0.1;

  const fodMaterial = useMemo(() => {
    if (irMode) return materials.fodThermal;
    if (params.fodType === 'acrylic') return materials.fodAcrylic;
    if (params.fodType === 'aluminum') return materials.fodAluminum;
    return materials.fodCopper;
  }, [irMode, params.fodType, materials]);

  return (
    <group>
      {/* ==================== LAB BENCH BASE & TX PEDESTAL ==================== */}
      {/* Main smoked-acrylic optical bench base */}
      <AcrylicBlock
        size={[16.2, 0.45, 9.6]}
        position={[0.6, -0.82, -0.4]}
        material={materials.smokedAcrylic}
        edgeMaterial={materials.acrylicEdge}
      />

      {/* 4 Brushed aluminum bench feet */}
      {[
        [-6.9, -1.16, -4.6],
        [8.1, -1.16, -4.6],
        [-6.9, -1.16, 3.8],
        [8.1, -1.16, 3.8],
      ].map((pos, i) => (
        <mesh
          key={i}
          position={pos as [number, number, number]}
          material={materials.brushedAlum}
        >
          <cylinderGeometry args={[0.38, 0.44, 0.24, 20]} />
        </mesh>
      ))}

      {/* Smoked acrylic Tx coil pedestal */}
      <AcrylicBlock
        size={[6.2, 0.36, 6.2]}
        position={[0, -0.415, 0]}
        material={materials.clearAcrylic}
        edgeMaterial={materials.acrylicEdge}
      />

      {/* ==================== 3-AXIS GANTRY PILLARS & LEADSCREW ==================== */}
      {/* Left brushed aluminum vertical guide pillar */}
      <mesh position={[-4.6, 4.45, -3.35]} material={materials.brushedAlum} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 10.1, 24]} />
      </mesh>
      <mesh position={[-4.6, -0.51, -3.35]} material={materials.darkAnodized}>
        <cylinderGeometry args={[0.36, 0.4, 0.18, 24]} />
      </mesh>

      {/* Millimeter tick-mark scale bar mounted on left pillar */}
      <mesh position={[-4.6, 3.25, -3.1]} material={materials.darkAnodized}>
        <boxGeometry args={[0.34, 6.9, 0.04]} />
      </mesh>
      <lineSegments
        position={[-4.6, 0.0, -3.075]}
        geometry={mmScaleGeo}
        material={materials.scaleTickMat}
      />

      {/* Right brushed aluminum vertical guide pillar */}
      <mesh position={[6.8, 4.45, -3.35]} material={materials.brushedAlum} castShadow>
        <cylinderGeometry args={[0.22, 0.22, 10.1, 24]} />
      </mesh>
      <mesh position={[6.8, -0.51, -3.35]} material={materials.darkAnodized}>
        <cylinderGeometry args={[0.36, 0.4, 0.18, 24]} />
      </mesh>

      {/* Precision Z-axis micrometer leadscrew + thread rings + top thimble */}
      <mesh position={[-3.85, 4.75, -3.35]} material={materials.steelRod}>
        <cylinderGeometry args={[0.1, 0.1, 10.7, 18]} />
      </mesh>
      <instancedMesh
        ref={threadMeshRef}
        args={[threadRingGeo, materials.steelRod, LEADSCREW_THREAD_COUNT]}
      />
      <mesh position={[-3.85, -0.51, -3.35]} material={materials.brass}>
        <cylinderGeometry args={[0.24, 0.26, 0.18, 20]} />
      </mesh>
      {/* Top micrometer drum & knurled knob */}
      <mesh ref={zKnobRef} position={[-3.85, 10.22, -3.35]} material={materials.brass}>
        <cylinderGeometry args={[0.32, 0.32, 0.56, 24]} />
      </mesh>

      {/* Top smoked acrylic gantry crossbar */}
      <AcrylicBlock
        size={[12.8, 0.36, 1.25]}
        position={[1.1, 9.68, -3.35]}
        material={materials.smokedAcrylic}
        edgeMaterial={materials.acrylicEdge}
      />

      {/* ==================== CLASS-D MOSFET DRIVER PCB BLOCK ==================== */}
      <group position={[-4.95, -0.52, 1.5]}>
        {/* FR4 PCB substrate */}
        <mesh position={[0, 0, 0]} material={materials.pcbSubstrate} receiveShadow>
          <boxGeometry args={[2.35, 0.12, 2.95]} />
        </mesh>

        {/* Copper bus traces running toward Tx coil */}
        <mesh position={[1.45, 0.04, -0.55]} material={materials.copperTrace}>
          <boxGeometry args={[1.4, 0.03, 0.16]} />
        </mesh>
        <mesh position={[1.45, 0.04, -0.95]} material={materials.copperTrace}>
          <boxGeometry args={[1.4, 0.03, 0.16]} />
        </mesh>

        {/* Class-D MOSFET heatsink + power stage (illuminates in IR Thermal View!) */}
        <group position={[0.15, 0.32, -0.25]}>
          <mesh
            material={irMode ? materials.mosfetThermal : materials.darkAnodized}
            castShadow
          >
            <boxGeometry args={[1.25, 0.5, 1.3]} />
          </mesh>
          {/* Cooling fins */}
          {[-0.42, -0.14, 0.14, 0.42].map((fz, idx) => (
            <mesh
              key={idx}
              position={[0, 0.28, fz]}
              material={irMode ? materials.mosfetThermal : materials.brushedAlum}
            >
              <boxGeometry args={[1.22, 0.16, 0.08]} />
            </mesh>
          ))}
        </group>

        {/* Gate driver IC & DC-link bulk capacitor */}
        <mesh position={[-0.68, 0.14, 0.35]} material={materials.pcbComponent}>
          <boxGeometry args={[0.45, 0.16, 0.6]} />
        </mesh>
        <mesh position={[-0.65, 0.32, -0.75]} material={materials.darkAnodized}>
          <cylinderGeometry args={[0.26, 0.26, 0.52, 18]} />
        </mesh>

        {/* DC Supply screw terminal & status LED */}
        <mesh position={[-0.75, 0.2, 1.15]} material={materials.brass}>
          <boxGeometry args={[0.55, 0.28, 0.38]} />
        </mesh>
        <mesh position={[0.85, 0.11, 1.18]}>
          <sphereGeometry args={[0.075, 12, 12]} />
          <meshBasicMaterial color={isPowerOn ? '#22c55e' : '#ef4444'} />
        </mesh>
      </group>

      {/* ==================== FOD GUIDE RAIL & INSERTABLE FOD PLATE ==================== */}
      {/* Slim slotted acrylic FOD support post on the left (-X) side */}
      <AcrylicBlock
        size={[0.28, 4.2, 0.72]}
        position={[-3.25, 1.5, 0]}
        material={materials.clearAcrylic}
        edgeMaterial={materials.acrylicEdge}
      />

      {params.fodType !== 'none' && (
        <group ref={fodGroupRef} position={[0, (params.zMm + 4.0) / 20, 0]}>
          {/* FOD coupon plate (50 x 50 mm; thickness: 5mm acrylic or 1mm Al/Cu) */}
          <mesh position={[0, 0, 0]} material={fodMaterial} castShadow receiveShadow>
            <boxGeometry args={[5.0, fodThickness, 5.0]} />
          </mesh>
          {params.fodType === 'acrylic' && !irMode && (
            <lineSegments geometry={fodEdgesGeo} material={materials.fodAcrylicEdge} />
          )}

          {/* Acrylic slide grip / handle tab */}
          <AcrylicBlock
            size={[1.4, 0.14, 0.85]}
            position={[0, 0, 2.92]}
            material={materials.clearAcrylic}
            edgeMaterial={materials.acrylicEdge}
          />
          {/* Guide clamp engaging left FOD support post */}
          <mesh position={[-2.85, 0, 0]} material={materials.darkAnodized}>
            <boxGeometry args={[0.75, 0.22, 0.55]} />
          </mesh>
        </group>
      )}

      {/* ==================== ANIMATED 3-AXIS RX STAGE & GIMBAL ==================== */}
      <group ref={zBridgeRef} position={[0, (params.zMm + 4.0) / 10, 0]}>
        {/* Left & right vertical guide bearing blocks */}
        <mesh position={[-4.6, 0, -3.35]} material={materials.darkAnodized}>
          <cylinderGeometry args={[0.36, 0.36, 0.75, 22]} />
        </mesh>
        <mesh position={[6.8, 0, -3.35]} material={materials.darkAnodized}>
          <cylinderGeometry args={[0.36, 0.36, 0.75, 22]} />
        </mesh>
        {/* Z-leadscrew brass nut */}
        <mesh position={[-3.85, 0, -3.35]} material={materials.brass}>
          <cylinderGeometry args={[0.24, 0.24, 0.48, 18]} />
        </mesh>

        {/* Horizontal twin lateral guide rails + X-axis micrometer leadscrew */}
        <mesh
          position={[1.1, -0.18, -3.35]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.steelRod}
        >
          <cylinderGeometry args={[0.08, 0.08, 11.4, 16]} />
        </mesh>
        <mesh
          position={[1.1, 0.18, -3.35]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.steelRod}
        >
          <cylinderGeometry args={[0.08, 0.08, 11.4, 16]} />
        </mesh>
        <mesh
          position={[1.35, 0.38, -3.35]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.steelRod}
        >
          <cylinderGeometry args={[0.065, 0.065, 11.9, 14]} />
        </mesh>
        {/* Right-side X-axis micrometer knob */}
        <mesh
          ref={xKnobRef}
          position={[7.45, 0.38, -3.35]}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.brass}
        >
          <cylinderGeometry args={[0.24, 0.24, 0.48, 20]} />
        </mesh>

        {/* Sliding Lateral Carriage (dx) */}
        <group ref={dxCarriageRef} position={[params.dxMm / 10, 0, 0]}>
          <mesh position={[0, 0.04, -3.35]} material={materials.brushedAlum}>
            <boxGeometry args={[1.15, 0.76, 0.68]} />
          </mesh>
          {/* Protractor dial flange on rear gimbal housing */}
          <mesh
            position={[0, 0, -2.98]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.darkAnodized}
          >
            <cylinderGeometry args={[0.42, 0.42, 0.1, 24]} />
          </mesh>

          {/* Tilting Rx Gimbal Cradle (theta around Z-axis) */}
          <group ref={rxGimbalRef} position={[0, 0, 0]}>
            {/* Rear pivot shaft linking carriage to Rx cradle */}
            <mesh
              position={[0, 0, -2.92]}
              rotation={[Math.PI / 2, 0, 0]}
              material={materials.steelRod}
            >
              <cylinderGeometry args={[0.11, 0.11, 0.44, 16]} />
            </mesh>
            {/* Rear vertical gimbal arm rising clear behind ferrite (z = -2.84) */}
            <mesh position={[0, 0.16, -2.84]} material={materials.brushedAlum}>
              <boxGeometry args={[0.36, 0.42, 0.12]} />
            </mesh>
            {/* Smoked acrylic top Rx mounting cradle plate above Rx ferrite */}
            <AcrylicBlock
              size={[5.8, 0.14, 5.8]}
              position={[0, 0.31, 0]}
              material={materials.clearAcrylic}
              edgeMaterial={materials.acrylicEdge}
            />

            {/* Rx SpiralCoilMesh payload mounted cleanly inside gimbal */}
            {rxChildren}
          </group>
        </group>
      </group>
    </group>
  );
};
