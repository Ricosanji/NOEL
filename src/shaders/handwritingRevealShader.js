import * as THREE from 'three';

/**
 * Shader hiển thị nét chữ viết tay hiện dần từ trái sang phải, từ trên xuống dưới
 * kèm khung viền vàng cố định & ánh ngòi bút vàng lấp lánh dọc biên nét viết.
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
        float rowCount = 10.0;
        float rowIndex = floor(clamp(1.0 - vUv.y, 0.0, 0.999) * rowCount);
        float rowProgress = clamp(uProgress * rowCount - rowIndex, 0.0, 1.0);
        float sweep = smoothstep(rowProgress - 0.14, rowProgress + 0.03, vUv.x);
        float revealed = 1.0 - sweep;

        // Ánh vàng ngòi bút ngay tại điểm nét đang viết
        float nibGlow = exp(-abs(vUv.x - rowProgress) * 28.0) * step(0.01, rowProgress) * step(rowProgress, 0.99);

        // Nền giấy kem ngà dịu mắt (tránh lóa sáng chữ) có viền vàng sang trọng
        float edgeShade = length((vUv - vec2(0.5)) * vec2(1.0, 0.85));
        vec3 paperCol = mix(vec3(0.91, 0.87, 0.79), vec3(0.84, 0.78, 0.68), smoothstep(0.32, 0.78, edgeShade));
        vec3 goldLine = vec3(0.76, 0.56, 0.24);

        // Khung viền kép mảnh luôn hiện rõ quanh trang giấy
        float bx = abs(vUv.x - 0.5);
        float by = abs(vUv.y - 0.5);
        float outerFrame = step(0.452, max(bx, by)) * (1.0 - step(0.464, max(bx, by)));
        float innerFrame = step(0.432, max(bx, by)) * (1.0 - step(0.438, max(bx, by)));
        paperCol = mix(paperCol, goldLine, clamp(outerFrame * 0.68 + innerFrame * 0.36, 0.0, 1.0));

        float inkMask = clamp(tex.a * 1.25, 0.0, 1.0) * revealed;
        vec3 col = mix(paperCol, tex.rgb, inkMask);
        vec3 goldNib = vec3(1.0, 0.84, 0.44);
        col += goldNib * nibGlow * tex.a * 0.9;
        col += goldNib * nibGlow * 0.07 * (0.8 + 0.2 * sin(uTime * 8.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}
