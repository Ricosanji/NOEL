import * as THREE from 'three';

export function createSnowParticlesMaterial(options = {}) {
  const {
    size = 0.08,
    opacity = 0.9,
    areaRadius = 3.85,
    areaHeight = 5.4,
    yOffset = 1.4,
    fallSpeed = 0.72,
    globeClip = 1.0,
    softness = 0.45
  } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBlizzard: { value: 0 },
      uSize: { value: size },
      uOpacity: { value: opacity },
      uAreaRadius: { value: areaRadius },
      uAreaHeight: { value: areaHeight },
      uYOffset: { value: yOffset },
      uFallSpeed: { value: fallSpeed },
      uGlobeClip: { value: globeClip },
      uSoftness: { value: softness }
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;

      uniform float uTime;
      uniform float uBlizzard;
      uniform float uSize;
      uniform float uAreaRadius;
      uniform float uAreaHeight;
      uniform float uYOffset;
      uniform float uFallSpeed;
      uniform float uGlobeClip;

      varying vec2 vUv;
      varying float vAlpha;

      void main() {
        vUv = uv;

        // aSeed: x = radiusRatio [0..1], y = angle [0..2PI], z = heightPhase [0..1], w = scale/speed [0.5..1.5]
        float r = sqrt(aSeed.x) * uAreaRadius;
        float baseAngle = aSeed.y;
        float speedMult = mix(0.75, 1.35, fract(aSeed.w * 3.17));

        // Rơi tuần hoàn + xoáy lốc khi lắc bão tuyết
        float fallRate = uFallSpeed * speedMult * (1.0 + uBlizzard * 2.2);
        float yNorm = fract(aSeed.z - uTime * (fallRate / uAreaHeight));

        // Trong cơn bão tuyết, một phần tuyết bị cuốn bay xoáy ngược lên
        float swirlSpin = uTime * (0.18 + uBlizzard * 3.6) * (0.7 + 0.6 * aSeed.x);
        float angle = baseAngle + swirlSpin;

        float swayX = sin(uTime * 1.15 + aSeed.y * 2.0) * (0.18 + uBlizzard * 0.45);
        float swayZ = cos(uTime * 0.95 + aSeed.z * 6.28) * (0.18 + uBlizzard * 0.45);

        vec3 center = vec3(
          cos(angle) * r + swayX,
          (yNorm - 0.5) * uAreaHeight + uYOffset + sin(angle * 2.0) * uBlizzard * 0.45,
          sin(angle) * r + swayZ
        );

        // Giữ tuyết lớp 1 gọn gàng bên trong vòm pha lê quả cầu tuyết
        float clipAlpha = 1.0;
        if (uGlobeClip > 0.5) {
          vec3 globeCenter = vec3(0.0, 1.05, 0.0);
          vec3 rel = center - globeCenter;
          float d = length(rel);
          float maxR = 3.85;
          if (d > maxR) {
            center = globeCenter + normalize(rel) * (maxR * 0.96);
          }
          clipAlpha = smoothstep(0.0, 0.35, center.y + 0.15) * (1.0 - smoothstep(maxR * 0.86, maxR, d));
        }

        // Camera-aligned billboarding
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        float flakeSize = uSize * (0.65 + aSeed.w * 0.7) * (1.0 + uBlizzard * 0.22);
        vec4 worldBase = modelMatrix * vec4(center, 1.0);
        vec3 worldPos = worldBase.xyz + (camRight * position.x + camUp * position.y) * flakeSize;

        vAlpha = clipAlpha * (0.55 + 0.45 * fract(aSeed.w * 7.13));
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uSoftness;

      varying vec2 vUv;
      varying float vAlpha;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float dist = length(p);
        if (dist > 1.0) discard;

        float core = 1.0 - smoothstep(0.0, 1.0, dist);
        float glow = pow(max(core, 0.0001), mix(1.4, 2.8, uSoftness));
        float sparkle = smoothstep(0.45, 0.0, dist) * 0.35;

        vec3 col = mix(vec3(0.84, 0.93, 1.0), vec3(1.0, 0.99, 0.96), sparkle);
        float alpha = (glow + sparkle) * uOpacity * vAlpha;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}
