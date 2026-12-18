import * as THREE from 'three';

/**
 * Shader vầng hào quang Boss "Bóng Đêm Giáng Sinh" biến đổi màu sắc theo 3 giai đoạn
 * và tan rã thành ánh sáng khi bị đánh bại.
 */
export function createBossAuraMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: 0 },
      uDamageFlash: { value: 0 },
      uDissolve: { value: 0 }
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
      uniform float uPhase;
      uniform float uDamageFlash;
      uniform float uDissolve;

      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float angle = atan(p.y, p.x);
        float petals = sin(angle * (6.0 + uPhase * 2.0) - uTime * (1.8 + uPhase * 0.7)) * 0.5 + 0.5;
        float rings = sin(r * 16.0 - uTime * 3.5) * 0.5 + 0.5;

        float core = 1.0 - smoothstep(0.0, 0.36, r);
        float corona = (1.0 - smoothstep(0.28, 0.98, r)) * (0.55 + 0.45 * petals);

        vec3 p0 = vec3(0.32, 0.78, 1.0); // Bông tuyết lam
        vec3 p1 = vec3(0.72, 0.42, 0.98); // Đóa hoa tím
        vec3 p2 = vec3(0.22, 0.96, 0.74); // Bão cực quang

        vec3 phaseCol = mix(p0, p1, smoothstep(0.0, 1.0, uPhase));
        phaseCol = mix(phaseCol, p2, smoothstep(1.0, 2.0, uPhase));

        vec3 col = mix(phaseCol, vec3(0.08, 0.06, 0.16), core * 0.72);
        col += vec3(1.0, 0.86, 0.56) * rings * (1.0 - r) * 0.32;
        col = mix(col, vec3(1.0, 0.96, 0.85), uDamageFlash * 0.65);

        float alpha = clamp((core * 0.92 + corona * 0.75) * (1.0 - uDissolve), 0.0, 1.0);
        gl_FragColor = vec4(col * (1.0 + uDamageFlash * 0.6), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}
