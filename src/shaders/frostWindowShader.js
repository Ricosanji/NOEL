import * as THREE from 'three';

/**
 * Shader kính cửa sổ phủ sương giá tương tác theo DataTexture (R = độ dày sương,
 * G = hình khắc trái tim/tên ở màn kết, B = vệt chạm ấm).
 */
export function createFrostWindowMaterial(maskTexture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMaskTex: { value: maskTexture },
      uTime: { value: 0 },
      uWindDir: { value: 1.0 },
      uWindStrength: { value: 0.0 },
      uReveal: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMaskTex;
      uniform float uTime;
      uniform float uWindDir;
      uniform float uWindStrength;
      uniform float uReveal;

      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 41.3);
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

      float crystalFbm(vec2 p) {
        float v = 0.0;
        v += 0.55 * noise(p);
        p = p * 2.15 + vec2(4.2, 8.7);
        v += 0.3 * noise(p);
        p = p * 2.3 + vec2(9.1, 2.4);
        v += 0.15 * noise(p);
        return v;
      }

      void main() {
        vec4 mask = texture2D(uMaskTex, vUv);
        float frostAmount = mask.r;
        float finaleGlyph = mask.g;
        float warmGlow = mask.b;

        // Hoa văn tinh thể băng trên kính
        float fern = crystalFbm(vUv * 12.0 + vec2(0.25, -0.15));
        float microIce = noise(vUv * 42.0);
        float edgeFrost = smoothstep(0.32, 0.72, length(vUv - 0.5));

        // Luồng gió băng thổi xéo qua mặt kính khi có gió giật
        float windStreak = noise(vec2(vUv.x * 6.0 - uTime * 2.6 * uWindDir, vUv.y * 18.0));
        float windLayer = smoothstep(0.56, 0.92, windStreak) * uWindStrength * 0.45;

        float effectiveFrost = clamp(frostAmount * (0.72 + fern * 0.35 + edgeFrost * 0.15) + windLayer, 0.0, 1.0);

        // Màu kính băng lạnh + ánh viền ngưng tụ quanh vùng vừa lau
        vec3 frostCol = mix(vec3(0.56, 0.76, 0.94), vec3(0.88, 0.95, 1.0), fern * 0.65 + microIce * 0.35);
        float condensationRim = smoothstep(0.18, 0.45, frostAmount) * (1.0 - smoothstep(0.45, 0.85, frostAmount));
        frostCol += vec3(0.18, 0.32, 0.44) * condensationRim * 0.4;

        // Vệt ấm ánh vàng khi ngón tay đang lướt
        frostCol += vec3(1.0, 0.82, 0.46) * warmGlow * 0.45;

        // Khắc chữ/trái tim bằng sương vàng pha lê ở màn kết thúc
        float etched = finaleGlyph * uReveal;
        vec3 etchColor = mix(vec3(0.85, 0.95, 1.0), vec3(1.0, 0.86, 0.56), 0.58 + 0.25 * sin(uTime * 2.4 + vUv.x * 6.0));
        frostCol = mix(frostCol, etchColor * 1.25, etched);

        float alpha = clamp(effectiveFrost * 0.88 + etched * 0.82 + warmGlow * 0.25, 0.03, 0.94);
        gl_FragColor = vec4(frostCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false
  });
}
