import * as THREE from 'three';

export function createAuroraMaterial(options = {}) {
  const {
    opacity = 0.85,
    phase = 0.0,
    quality = 1.0
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBreath: { value: 0 },
      uBlizzard: { value: 0 },
      uOpacity: { value: opacity },
      uPhase: { value: phase },
      uQuality: { value: quality }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPhase;
      uniform float uBlizzard;
      varying vec2 vUv;
      varying float vWave;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float speed = 0.28 + uBlizzard * 0.45;
        float sway = sin(pos.x * 0.16 + uTime * speed + uPhase) * 2.2
                   + cos(pos.x * 0.34 - uTime * speed * 0.7 + uPhase * 1.3) * 1.1;
        pos.z += sway * (0.45 + uv.y * 0.75);
        pos.y += sin(pos.x * 0.12 + uTime * 0.22 + uPhase) * 0.9 * uv.y;
        vWave = sway;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBreath;
      uniform float uBlizzard;
      uniform float uOpacity;
      uniform float uPhase;
      uniform float uQuality;

      varying vec2 vUv;
      varying float vWave;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float val = 0.0;
        float amp = 0.52;
        val += amp * noise(p);
        p = p * 2.03 + vec2(7.1, 3.7);
        amp *= 0.5;
        val += amp * noise(p);
        if (uQuality > 0.45) {
          p = p * 2.07 + vec2(1.9, 9.2);
          amp *= 0.5;
          val += amp * noise(p);
        }
        return val;
      }

      void main() {
        float t = uTime * (0.24 + uBlizzard * 0.25) + uPhase;
        vec2 flowUv = vec2(vUv.x * 4.8 + sin(vUv.y * 2.6 - t * 0.55) * 0.22, vUv.y * 1.4 - t * 0.28);

        float n1 = fbm(flowUv);
        float n2 = fbm(vec2(vUv.x * 9.5 - t * 0.35, vUv.y * 0.7 + n1 * 0.85));

        // Dải tia cực quang dựng đứng mềm mại
        float rays = smoothstep(0.28, 0.88, n1 * 0.65 + n2 * 0.55);
        float verticalProfile = smoothstep(0.0, 0.22, vUv.y) * pow(max(1.0 - smoothstep(0.18, 1.0, vUv.y), 0.0001), 1.35);
        float horizFade = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));

        float intensity = rays * verticalProfile * horizFade;
        intensity *= (0.86 + uBreath * 0.85 + uBlizzard * 0.35);

        // Bảng màu cực quang Bắc Âu: ngọc lục bảo -> xanh lam -> tím thạch anh -> ánh vàng nhẹ
        vec3 colMint = vec3(0.15, 0.92, 0.70);
        vec3 colCyan = vec3(0.22, 0.68, 0.98);
        vec3 colViolet = vec3(0.56, 0.28, 0.92);
        vec3 colGold = vec3(0.98, 0.82, 0.52);

        vec3 auroraCol = mix(colMint, colCyan, smoothstep(0.15, 0.62, vUv.y + n2 * 0.18));
        auroraCol = mix(auroraCol, colViolet, smoothstep(0.45, 0.92, vUv.y));
        auroraCol = mix(auroraCol, colGold, smoothstep(0.55, 0.95, n2) * 0.24 * (1.0 - vUv.y));

        float alpha = clamp(intensity * uOpacity, 0.0, 0.92);
        gl_FragColor = vec4(auroraCol * (0.95 + intensity * 0.85), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}
