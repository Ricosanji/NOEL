import * as THREE from 'three';

/**
 * Shader đường trượt tuyết 3D tốc độ cao đồng bộ nhịp nhạc (uBeatPulse)
 * và hiệu ứng tuyết lở Boss (uBossIntensity).
 */
export function createSkiTrackMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uBeatPulse: { value: 0 },
      uBossIntensity: { value: 0 },
      uSteer: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uScroll;
      uniform float uBeatPulse;
      uniform float uBossIntensity;
      uniform float uSteer;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(213.4, 532.1));
        p += dot(p, p + 19.8);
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
        vec2 uvScroll = vec2(vUv.x * 6.0, vUv.y * 26.0 - uScroll);
        float powder = noise(uvScroll) * 0.6 + noise(uvScroll * 2.4) * 0.4;

        // Nền tuyết đêm ánh lam sang trọng
        vec3 snowShadow = vec3(0.11, 0.19, 0.34);
        vec3 snowLit = vec3(0.68, 0.82, 0.96);
        vec3 col = mix(snowShadow, snowLit, powder * 0.72 + 0.22);

        // Hai rãnh trượt nhẹ và đường dẫn tâm
        float xCentered = vUv.x * 2.0 - 1.0;
        float laneLine = exp(-abs(abs(xCentered) - 0.38) * 28.0);
        float centerGlow = exp(-abs(xCentered - uSteer * 0.25) * 10.0) * 0.16;

        // Dải sóng cực quang chạy dọc mặt tuyết theo nhịp nhạc
        float beatBand = sin(vUv.y * 22.0 - uScroll * 1.45) * 0.5 + 0.5;
        vec3 auroraTint = mix(vec3(0.16, 0.92, 0.70), vec3(0.42, 0.58, 1.0), vUv.x);
        col += auroraTint * beatBand * (0.14 + uBeatPulse * 0.26);
        col += vec3(0.95, 0.82, 0.48) * laneLine * (0.28 + uBeatPulse * 0.32);
        col += vec3(0.55, 0.88, 1.0) * centerGlow;

        // Viền tối hai bên sườn núi và sương trắng cảnh báo tuyết lở Boss
        float edgeShade = smoothstep(0.68, 1.0, abs(xCentered));
        col = mix(col, vec3(0.03, 0.06, 0.14), edgeShade * 0.78);
        col = mix(col, vec3(0.88, 0.94, 1.0), uBossIntensity * edgeShade * 0.45);

        // Mờ dần về phía chân trời xa
        float farFade = smoothstep(0.98, 0.72, vUv.y);
        col = mix(vec3(0.04, 0.08, 0.18), col, farFade);

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
