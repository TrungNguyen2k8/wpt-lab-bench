import * as THREE from 'three';

export interface ThermalStop {
  tempC: number;
  hex: string;
  rgb: [number, number, number];
}

export const IRONBOW_STOPS: readonly ThermalStop[] = [
  { tempC: 25, hex: '#0b0633', rgb: [11, 6, 51] },
  { tempC: 40, hex: '#5a189a', rgb: [90, 24, 154] },
  { tempC: 55, hex: '#c9184a', rgb: [201, 24, 74] },
  { tempC: 75, hex: '#ff7b00', rgb: [255, 123, 0] },
  { tempC: 95, hex: '#fff3b0', rgb: [255, 243, 176] },
];

export const THERMAL_SCALE_MIN_C = 25;
export const THERMAL_SCALE_MAX_C = 110;

/**
 * Interpolate an Ironbow/FLIR false-color RGB triplet for a given temperature (°C).
 */
export function tempToRgb(tempC: number): [number, number, number] {
  if (!Number.isFinite(tempC) || tempC <= IRONBOW_STOPS[0].tempC) {
    return [...IRONBOW_STOPS[0].rgb];
  }
  const last = IRONBOW_STOPS[IRONBOW_STOPS.length - 1];
  if (tempC >= last.tempC) {
    return [...last.rgb];
  }

  for (let i = 0; i < IRONBOW_STOPS.length - 1; i++) {
    const a = IRONBOW_STOPS[i];
    const b = IRONBOW_STOPS[i + 1];
    if (tempC >= a.tempC && tempC <= b.tempC) {
      const t = (tempC - a.tempC) / (b.tempC - a.tempC);
      return [
        Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * t),
        Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * t),
        Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * t),
      ];
    }
  }
  return [...last.rgb];
}

/**
 * Convert a temperature (°C) into an Ironbow/FLIR hex color string (#rrggbb).
 */
export function tempToHex(tempC: number): string {
  const [r, g, b] = tempToRgb(tempC);
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * CSS linear-gradient string matching the 25°C - 110°C FLIR colorbar.
 */
export function getIronbowCssGradient(): string {
  const span = THERMAL_SCALE_MAX_C - THERMAL_SCALE_MIN_C;
  const stops = IRONBOW_STOPS.map((stop) => {
    const pct = Math.max(0, Math.min(100, ((stop.tempC - THERMAL_SCALE_MIN_C) / span) * 100));
    return `${stop.hex} ${pct.toFixed(1)}%`;
  });
  stops.push(`${IRONBOW_STOPS[IRONBOW_STOPS.length - 1].hex} 100%`);
  return `linear-gradient(to right, ${stops.join(', ')})`;
}

const THERMAL_VERTEX_SHADER = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vLocalPos = position;
    vNormalView = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPosition.xyz;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const THERMAL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTempC;
  uniform float uAmbientC;
  uniform float uMaxRadius;
  uniform float uFalloff;
  uniform float uOpacity;
  uniform float uUseRadial3D;

  varying vec3 vLocalPos;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  vec3 ironbow(float tC) {
    vec3 c0 = vec3(11.0, 6.0, 51.0) / 255.0;     // 25 C: #0b0633
    vec3 c1 = vec3(90.0, 24.0, 154.0) / 255.0;   // 40 C: #5a189a
    vec3 c2 = vec3(201.0, 24.0, 74.0) / 255.0;   // 55 C: #c9184a
    vec3 c3 = vec3(255.0, 123.0, 0.0) / 255.0;   // 75 C: #ff7b00
    vec3 c4 = vec3(255.0, 243.0, 176.0) / 255.0; // 95 C+: #fff3b0

    if (tC <= 25.0) return c0;
    if (tC < 40.0) return mix(c0, c1, (tC - 25.0) / 15.0);
    if (tC < 55.0) return mix(c1, c2, (tC - 40.0) / 15.0);
    if (tC < 75.0) return mix(c2, c3, (tC - 55.0) / 20.0);
    if (tC < 95.0) return mix(c3, c4, (tC - 75.0) / 20.0);
    return c4;
  }

  void main() {
    float rDist = uUseRadial3D > 0.5 ? length(vLocalPos) : length(vLocalPos.xz);
    float rNorm = clamp(rDist / max(uMaxRadius, 0.001), 0.0, 1.0);
    float heatProfile = 1.0 - uFalloff * pow(rNorm, 1.35);
    float localTemp = uAmbientC + max(uTempC - uAmbientC, 0.0) * heatProfile;

    vec3 thermalCol = ironbow(localTemp);

    // Subtle 3D shading so geometry contour remains clear in IR view
    vec3 n = normalize(vNormalView);
    vec3 v = normalize(vViewPos);
    float ndotv = abs(dot(n, v));
    float shade = 0.84 + 0.16 * ndotv;

    gl_FragColor = vec4(thermalCol * shade, uOpacity);
  }
`;

export interface ThermalMaterialOptions {
  initialTempC?: number;
  ambientTempC?: number;
  maxRadius?: number;
  falloff?: number;
  opacity?: number;
  useRadial3D?: boolean;
  side?: THREE.Side;
  transparent?: boolean;
}

/**
 * Create a Three.js ShaderMaterial rendering Ironbow/FLIR false-color thermography
 * with a radial heat gradient from core to perimeter.
 */
export function createThermalMaterial(options: ThermalMaterialOptions = {}): THREE.ShaderMaterial {
  const {
    initialTempC = 25,
    ambientTempC = 25,
    maxRadius = 2.5,
    falloff = 0.28,
    opacity = 1.0,
    useRadial3D = false,
    side = THREE.FrontSide,
    transparent = opacity < 1.0,
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTempC: { value: initialTempC },
      uAmbientC: { value: ambientTempC },
      uMaxRadius: { value: maxRadius },
      uFalloff: { value: falloff },
      uOpacity: { value: opacity },
      uUseRadial3D: { value: useRadial3D ? 1.0 : 0.0 },
    },
    vertexShader: THERMAL_VERTEX_SHADER,
    fragmentShader: THERMAL_FRAGMENT_SHADER,
    side,
    transparent,
    depthWrite: !transparent,
  });
}
