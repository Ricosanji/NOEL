import * as THREE from 'three';

/**
 * Shader ngọn lửa nến pha lê sống động phản hồi theo hơi thở (uBreath),
 * mức nguy hiểm thổi quá mạnh (uDanger) và gió lạnh (uChill).
 */
export function createCandleFlameMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBreath: { value: 0.0 },
      uDanger: { value: 0.0 },
      uChill: { value: 0.0 },
      uAlive: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uBreath;
      uniform float uDanger;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float sway = sin(uTime * (6.0 + uDanger * 14.0) + uv.y * 5.0) * (0.04 + uBreath * 0.09 + uDanger * 0.14);
        pos.x += sway * uv.y;
        pos.y *= (0.92 + uBreath * 0.32 - uDanger * 0.12);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBreath;
      uniform float uDanger;
      uniform float uChill;
      uniform float uAlive;

      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        // Hình giọt lửa thuôn lên trên
        float taper = mix(0.68, 0.16, smoothstep(-0.7, 0.95, p.y));
        float wobble = sin(uTime * 11.0 + p.y * 4.5) * (0.04 + uDanger * 0.12);
        float dx = (p.x + wobble * (p.y * 0.5 + 0.5)) / max(0.08, taper);
        float dy = (p.y + 0.12) * 1.1;

        float shape = sqrt(dx * dx + dy * dy);
        float mask = 1.0 - smoothstep(0.55, 1.02, shape);

        float core = 1.0 - smoothstep(0.0, 0.55, shape);
        vec3 warmOuter = vec3(1.0, 0.52, 0.16);
        vec3 warmInner = vec3(1.0, 0.95, 0.72);
        vec3 overblowBlue = vec3(0.45, 0.85, 1.0);
        vec3 chillCyan = vec3(0.55, 0.82, 0.98);

        vec3 col = mix(warmOuter, warmInner, core);
        col = mix(col, overblowBlue, uDanger * 0.72);
        col = mix(col, chillCyan, uChill * 0.55);

        float flicker = 0.88 + 0.12 * sin(uTime * 22.0 + p.y * 6.0);
        float alpha = mask * flicker * uAlive;

        gl_FragColor = vec4(col * (1.1 + uBreath * 0.5), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}
