import * as THREE from 'three';

export function createVolumetricFogMaterial(options = {}) {
  const {
    colorCool = '#1d375e',
    colorWarm = '#d8a661',
    opacity = 0.22,
    speed = 0.12
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColorCool: { value: new THREE.Color(colorCool) },
      uColorWarm: { value: new THREE.Color(colorWarm) },
      uOpacity: { value: opacity },
      uSpeed: { value: speed },
      uBlizzard: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorCool;
      uniform vec3 uColorWarm;
      uniform float uOpacity;
      uniform float uSpeed;
      uniform float uBlizzard;

      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 centered = vUv * 2.0 - 1.0;
        float radial = smoothstep(1.0, 0.15, length(centered));

        float t = uTime * (uSpeed + uBlizzard * 0.25);
        float n1 = noise(vUv * 3.4 + vec2(t, -t * 0.4));
        float n2 = noise(vUv * 6.8 - vec2(t * 0.7, t * 0.25));
        float mist = smoothstep(0.24, 0.85, n1 * 0.65 + n2 * 0.35);

        float centerWarmth = smoothstep(0.85, 0.0, length(centered));
        vec3 col = mix(uColorCool, uColorWarm, centerWarmth * 0.42);
        float alpha = radial * mist * uOpacity * (1.0 + uBlizzard * 0.55);

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.55));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}
