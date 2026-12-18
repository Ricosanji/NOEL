import * as THREE from 'three';

/**
 * Shader sóng âm hình cực quang uốn lượn theo tần số Bass / Mid / Treble của hộp quà giọng nói.
 */
export function createVoiceAuroraWaveMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uEnergy: { value: 0.15 },
      uBass: { value: 0.1 },
      uMid: { value: 0.1 },
      uTreble: { value: 0.1 },
      uOpen: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uEnergy;
      uniform float uBass;
      uniform float uMid;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float env = sin(uv.x * 3.14159);
        float wave = sin(uv.x * 10.0 - uTime * 3.2) * (0.14 + uBass * 0.55)
                   + cos(uv.x * 18.0 + uTime * 4.5) * (0.08 + uMid * 0.35);
        pos.y += wave * env * (0.5 + uv.y * 0.8);
        pos.z += sin(uv.x * 6.0 + uTime * 2.0) * (0.12 + uEnergy * 0.28) * env;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uEnergy;
      uniform float uBass;
      uniform float uMid;
      uniform float uTreble;
      uniform float uOpen;

      varying vec2 vUv;

      void main() {
        float xFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float waveLine = sin(vUv.x * 14.0 - uTime * 4.0) * (0.12 + uMid * 0.26)
                       + cos(vUv.x * 26.0 + uTime * 6.2) * (0.04 + uTreble * 0.18);
        float distFromRibbon = abs((vUv.y - 0.5) - waveLine * 0.65);

        float core = exp(-distFromRibbon * (12.0 - uEnergy * 4.0));
        float curtain = exp(-abs(vUv.y - 0.3) * 3.5) * (0.35 + uBass * 0.65);

        vec3 colMint = vec3(0.22, 0.94, 0.72);
        vec3 colGold = vec3(1.0, 0.84, 0.48);
        vec3 colViolet = vec3(0.62, 0.42, 0.98);

        vec3 col = mix(colMint, colViolet, smoothstep(0.15, 0.85, vUv.x));
        col = mix(col, colGold, core * (0.35 + uTreble * 0.55));

        float alpha = (core * 0.9 + curtain * 0.45) * xFade * uOpen;
        gl_FragColor = vec4(col * (1.0 + uEnergy * 0.8), clamp(alpha, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}
