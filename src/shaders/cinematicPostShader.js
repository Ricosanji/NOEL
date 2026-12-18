import * as THREE from 'three';

export const CinematicPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(390, 844) },
    uTime: { value: 0 },
    uDofStrength: { value: 0.65 },
    uFocusY: { value: 0.48 },
    uFocusRadius: { value: 0.28 },
    uVignetteStrength: { value: 0.42 },
    uGrainAmount: { value: 0.022 },
    uBlizzardFlash: { value: 0.0 },
    uSharpness: { value: 0.28 },
    uTransition: { value: 0.0 },
    uTransitionMode: { value: 0.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uDofStrength;
    uniform float uFocusY;
    uniform float uFocusRadius;
    uniform float uVignetteStrength;
    uniform float uGrainAmount;
    uniform float uBlizzardFlash;
    uniform float uSharpness;
    uniform float uTransition;
    uniform float uTransitionMode;

    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    vec3 sampleSoftDof(vec2 uv, float coc) {
      if (uDofStrength <= 0.05 || coc <= 0.001) {
        return texture2D(tDiffuse, uv).rgb;
      }

      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      float radius = coc * uDofStrength * 3.2;
      vec3 acc = texture2D(tDiffuse, uv).rgb;

      if (uDofStrength > 0.45) {
        // 8-tap golden angle bokeh blur
        vec2 offsets[8];
        offsets[0] = vec2(1.0, 0.0);
        offsets[1] = vec2(-0.737, 0.675);
        offsets[2] = vec2(0.087, -0.996);
        offsets[3] = vec2(0.608, 0.793);
        offsets[4] = vec2(-0.962, -0.270);
        offsets[5] = vec2(0.844, -0.536);
        offsets[6] = vec2(-0.342, 0.939);
        offsets[7] = vec2(-0.309, -0.951);

        for (int i = 0; i < 8; i++) {
          vec2 sampleUv = clamp(uv + offsets[i] * texel * radius, vec2(0.001), vec2(0.999));
          acc += texture2D(tDiffuse, sampleUv).rgb;
        }
        return acc / 9.0;
      } else {
        // 4-tap lightweight blur cho tier medium
        acc += texture2D(tDiffuse, clamp(uv + vec2(1.0, 0.6) * texel * radius, vec2(0.001), vec2(0.999))).rgb;
        acc += texture2D(tDiffuse, clamp(uv + vec2(-1.0, 0.6) * texel * radius, vec2(0.001), vec2(0.999))).rgb;
        acc += texture2D(tDiffuse, clamp(uv + vec2(0.6, -1.0) * texel * radius, vec2(0.001), vec2(0.999))).rgb;
        acc += texture2D(tDiffuse, clamp(uv + vec2(-0.6, -1.0) * texel * radius, vec2(0.001), vec2(0.999))).rgb;
        return acc / 5.0;
      }
    }

    void main() {
      // Hiệu ứng chuyển cảnh quang học GPU (Vortex Portal / Crystal Prism / Starlight Iris)
      float tr = clamp(uTransition, 0.0, 1.0);
      vec2 sampleUv = vUv;
      vec3 prismGlow = vec3(0.0);
      float radialFactor = 0.0;

      if (tr > 0.001) {
        vec2 center = vec2(0.5, 0.5);
        vec2 p = vUv - center;
        float aspect = max(uResolution.x, 1.0) / max(uResolution.y, 1.0);
        vec2 pAspect = vec2(p.x * aspect, p.y);
        float r = length(pAspect);
        float theta = atan(pAspect.y, pAspect.x);
        radialFactor = tr;

        if (uTransitionMode < 0.5) {
          // Mode 0: Aurora Vortex Portal (xoáy logarit + thu phóng + hào quang vàng-lục)
          float swirl = tr * (2.4 - smoothstep(0.0, 0.85, r) * 1.45);
          float s = sin(swirl);
          float c = cos(swirl);
          vec2 rotated = mat2(c, -s, s, c) * pAspect;
          float barrel = mix(1.0, max(0.32, 1.0 - tr * 0.62), smoothstep(0.05, 0.78, r));
          vec2 warped = rotated * barrel;
          sampleUv = clamp(center + vec2(warped.x / aspect, warped.y), vec2(0.001), vec2(0.999));

          float irisRing = exp(-pow(max(abs(r - mix(0.62, 0.08, tr)) * 12.0, 0.0001), 2.0));
          prismGlow = mix(vec3(0.38, 0.94, 0.78), vec3(1.0, 0.86, 0.54), tr) * irisRing * tr * 0.85;
        } else if (uTransitionMode < 1.5) {
          // Mode 1: Crystal Prism Refraction (khúc xạ lăng kính lục giác + zoom)
          float facets = 6.0;
          float sect = floor((theta + 3.14159265) / (6.2831853 / facets));
          float facetAngle = sect * (6.2831853 / facets);
          vec2 facetDir = vec2(cos(facetAngle), sin(facetAngle));
          vec2 pushUv = p * mix(1.0, 0.56, tr) + facetDir * (tr * 0.065 * smoothstep(0.05, 0.75, r));
          sampleUv = clamp(center + pushUv, vec2(0.001), vec2(0.999));
          prismGlow = vec3(0.55, 0.88, 1.0) * smoothstep(0.2, 0.85, r) * tr * 0.28;
        } else {
          // Mode 2: Starlight Iris Fold (thu phóng êm dịu ánh sao vàng)
          float zoomScale = mix(1.0, 0.68, tr);
          sampleUv = clamp(center + p * zoomScale, vec2(0.001), vec2(0.999));
          prismGlow = vec3(0.98, 0.84, 0.52) * exp(-max(r * 3.5, 0.0001)) * tr * 0.35;
        }
      }

      // Khoảng cách tilt-shift DOF tính từ tâm quả cầu tuyết
      vec2 focusCenter = vec2(0.5, uFocusY);
      vec2 d = (sampleUv - focusCenter) * vec2(0.72, 1.0);
      float distFocus = length(d);
      float coc = smoothstep(uFocusRadius, uFocusRadius + 0.42, distFocus);

      vec3 col = sampleSoftDof(sampleUv, coc);

      // Tăng độ sắc nét (Contrast-Adaptive Unsharp Mask) cho đường nét 3D & UI pha lê
      if (uSharpness > 0.01 && coc < 0.25 && tr < 0.15) {
        vec2 px = 1.0 / max(uResolution, vec2(1.0));
        vec3 nSum =
          texture2D(tDiffuse, clamp(sampleUv + vec2(px.x, 0.0), vec2(0.001), vec2(0.999))).rgb +
          texture2D(tDiffuse, clamp(sampleUv - vec2(px.x, 0.0), vec2(0.001), vec2(0.999))).rgb +
          texture2D(tDiffuse, clamp(sampleUv + vec2(0.0, px.y), vec2(0.001), vec2(0.999))).rgb +
          texture2D(tDiffuse, clamp(sampleUv - vec2(0.0, px.y), vec2(0.001), vec2(0.999))).rgb;
        vec3 detail = clamp(col - nSum * 0.25, vec3(-0.18), vec3(0.18));
        col += detail * uSharpness * (1.0 - coc * 4.0);
      }

      // Tán sắc quang học & nhòe xuyên tâm khi lao cổng 3D
      if (radialFactor > 0.01) {
        vec2 dirToCenter = normalize(sampleUv - vec2(0.5) + vec2(0.0001));
        float ca = radialFactor * 0.022 * distFocus;
        vec3 blurAcc = col;
        for (int k = 1; k <= 4; k++) {
          float fk = float(k) * 0.014 * radialFactor;
          vec2 bUv = clamp(sampleUv - dirToCenter * fk, vec2(0.001), vec2(0.999));
          blurAcc += texture2D(tDiffuse, bUv).rgb;
        }
        col = mix(col, blurAcc / 5.0, smoothstep(0.1, 0.95, radialFactor) * 0.8);
        col.r = mix(col.r, texture2D(tDiffuse, clamp(sampleUv + dirToCenter * ca, vec2(0.001), vec2(0.999))).r, 0.7);
        col.b = mix(col.b, texture2D(tDiffuse, clamp(sampleUv - dirToCenter * ca, vec2(0.001), vec2(0.999))).b, 0.7);
        col += prismGlow;
        // Làm tối êm về màu đêm sâu tại đúng điểm cắt scene (tr gần 1.0)
        float cutFade = pow(max(tr, 0.0001), 2.8);
        col = mix(col, vec3(0.015, 0.028, 0.075), cutFade * 0.88);
      }

      // Chút tách sắc nhẹ khi bão tuyết bùng nổ
      if (uBlizzardFlash > 0.01) {
        float shift = uBlizzardFlash * 0.0025 * distFocus;
        col.r = mix(col.r, texture2D(tDiffuse, clamp(sampleUv + vec2(shift, 0.0), vec2(0.001), vec2(0.999))).r, 0.65);
        col.b = mix(col.b, texture2D(tDiffuse, clamp(sampleUv - vec2(shift, 0.0), vec2(0.001), vec2(0.999))).b, 0.65);
      }

      // Color grading điện ảnh: vùng tối xanh đêm Bắc Âu, vùng sáng vàng champagne ấm
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 coolShadows = vec3(0.02, 0.05, 0.12);
      vec3 warmHighlights = vec3(1.06, 0.99, 0.90);
      col = mix(col + coolShadows * (1.0 - luma) * 0.35, col * warmHighlights, smoothstep(0.35, 0.95, luma));

      // Đường cong tương phản mềm (cinematic S-curve)
      col = clamp(col, 0.0, 1.5);
      vec3 curved = col * col * (3.0 - 2.0 * clamp(col, 0.0, 1.0));
      col = mix(col, curved, 0.16);

      // Vignette nhung mịn
      vec2 vigUv = vUv * (1.0 - vUv.yx);
      float vig = clamp(pow(max(vigUv.x * vigUv.y * 15.0, 0.0001), 0.34), 0.0, 1.0);
      col *= mix(1.0 - uVignetteStrength, 1.0, vig);

      // Hạt phim điện ảnh tinh tế
      float grain = (rand(vUv * uResolution + fract(uTime * 17.3)) - 0.5) * uGrainAmount;
      col += grain;

      gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    }
  `
};
