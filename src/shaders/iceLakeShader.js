import * as THREE from 'three';

export function createIceLakeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAuroraBoost: { value: 0 },
      uBlizzard: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAuroraBoost;
      uniform float uBlizzard;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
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
        float dist = length(centered);

        // Nền băng đêm sâu thẳm
        vec3 deepIce = vec3(0.035, 0.085, 0.175);
        vec3 midIce = vec3(0.09, 0.22, 0.36);

        // Gợn sóng phản chiếu cực quang trên mặt băng
        float ripple = noise(centered * 5.2 + vec2(uTime * 0.14, -uTime * 0.09));
        float auroraWave = sin(centered.x * 4.5 + ripple * 2.4 + uTime * 0.48) * 0.5 + 0.5;
        vec3 auroraRefl = mix(vec3(0.14, 0.85, 0.66), vec3(0.28, 0.58, 0.96), centered.y * 0.5 + 0.5);
        float auroraMask = smoothstep(0.22, 0.92, auroraWave) * (1.0 - dist * 0.55) * (0.36 + uAuroraBoost * 0.55);

        // Phản chiếu ánh vàng ấm áp từ các ngôi nhà & đèn lồng quanh hồ
        float glow1 = exp(-dot(centered - vec2(-0.42, 0.35), centered - vec2(-0.42, 0.35)) * 7.0);
        float glow2 = exp(-dot(centered - vec2(0.48, 0.18), centered - vec2(0.48, 0.18)) * 7.5);
        float glow3 = exp(-dot(centered - vec2(0.05, -0.45), centered - vec2(0.05, -0.45)) * 6.0);
        vec3 warmRefl = vec3(1.0, 0.74, 0.36) * (glow1 * 0.42 + glow2 * 0.36 + glow3 * 0.34);

        // Vân nứt tinh thể băng mảnh
        float crackSample = abs(noise(centered * 11.0) - 0.5) * 2.0;
        float cracks = (1.0 - smoothstep(0.02, 0.09, crackSample)) * 0.24;

        // Viền tuyết bám bờ hồ
        float frostRim = smoothstep(0.68, 0.98, dist + (ripple - 0.5) * 0.14);
        vec3 snowRimCol = vec3(0.76, 0.87, 0.98) * (1.0 + uBlizzard * 0.15);

        vec3 col = mix(deepIce, midIce, ripple * 0.65);
        col += auroraRefl * auroraMask;
        col += warmRefl * (0.75 + 0.25 * ripple);
        col += vec3(0.68, 0.88, 1.0) * cracks;
        col = mix(col, snowRimCol, frostRim * 0.78);

        gl_FragColor = vec4(col, 0.94);
      }
    `,
    transparent: true
  });
}
