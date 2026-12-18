import * as THREE from 'three';

/**
 * Shader hiển thị nét chữ viết tay hiện dần từ trái sang phải, từ trên xuống dưới
 * kèm ánh ngòi bút vàng lấp lánh dọc biên nét viết.
 */
export function createHandwritingRevealMaterial(textTexture) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTextTex: { value: textTexture },
      uProgress: { value: 0.0 },
      uTime: { value: 0.0 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;

      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTextTex;
      uniform float uProgress;
      uniform float uTime;

      varying vec2 vUv;

      void main() {
        vec4 tex = texture2D(uTextTex, vUv);

        // Chảy từng dòng từ trên (vUv.y = 1) xuống dưới (vUv.y = 0)
        float rowCount = 7.0;
        float rowIndex = floor((1.0 - vUv.y) * rowCount);
        float rowProgress = clamp(uProgress * rowCount - rowIndex, 0.0, 1.0);
        float sweep = smoothstep(rowProgress - 0.12, rowProgress + 0.02, vUv.x);
        float revealed = 1.0 - sweep;

        // Ánh vàng ngòi bút ngay tại điểm nét đang viết
        float nibGlow = exp(-abs(vUv.x - rowProgress) * 26.0) * step(0.01, rowProgress) * step(rowProgress, 0.99);

        // Nền giấy kem ngà ấm áp
        vec3 paperCol = vec3(0.96, 0.93, 0.86);
        vec3 inkCol = vec3(0.22, 0.15, 0.12);
        vec3 goldNib = vec3(1.0, 0.82, 0.42);

        float inkMask = tex.a * revealed;
        vec3 col = mix(paperCol, inkCol, inkMask);
        col += goldNib * nibGlow * tex.a * 0.95;
        col += goldNib * nibGlow * 0.08 * (0.8 + 0.2 * sin(uTime * 8.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
