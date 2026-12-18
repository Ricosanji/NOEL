import * as THREE from 'three';

export function createStarfieldMaterial(pixelRatio = 1) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uTwinkleBoost: { value: 1.0 },
      uOpacity: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aHero;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uTwinkleBoost;

      varying vec3 vColor;
      varying float vTwinkle;
      varying float vHero;

      void main() {
        vColor = aColor;
        vHero = aHero;

        float speed = mix(1.1, 2.4, aHero);
        float twinkle = 0.72 + 0.28 * sin(uTime * speed + aPhase);
        vTwinkle = mix(1.0, twinkle, 0.75 * uTwinkleBoost);

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (145.0 / max(10.0, -mvPosition.z)), 1.4, 34.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;

      varying vec3 vColor;
      varying float vTwinkle;
      varying float vHero;

      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float dist = length(p);
        if (dist > 1.0) discard;

        // Lõi sao tròn mềm
        float core = exp(-dist * dist * 7.5);
        float halo = exp(-dist * 3.2) * 0.45;

        // Tia chữ thập kim cương tinh tế cho sao sáng & sao chòm tên riêng
        float spikeX = exp(-abs(p.y) * 14.0) * exp(-abs(p.x) * 2.6);
        float spikeY = exp(-abs(p.x) * 14.0) * exp(-abs(p.y) * 2.6);
        float spikes = (spikeX + spikeY) * 0.55 * vHero;

        float lum = (core + halo + spikes) * vTwinkle;
        gl_FragColor = vec4(vColor * (0.9 + lum * 0.65), clamp(lum * uOpacity, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}

export function createConstellationLineMaterial(options = {}) {
  const { color = '#f6d692', opacity = 0.38 } = options;

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity }
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;

      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;

      varying vec3 vPos;

      void main() {
        float pulse = 0.78 + 0.22 * sin(vPos.x * 0.18 + vPos.y * 0.14 - uTime * 1.15);
        gl_FragColor = vec4(uColor, uOpacity * pulse);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
}
