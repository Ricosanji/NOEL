import * as THREE from 'three';

export function createSnowGlobeGlassMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uBlizzard: { value: 0 },
      uRimColorCool: { value: new THREE.Color('#9edfff') },
      uRimColorWarm: { value: new THREE.Color('#f6d28b') }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBlizzard;
      uniform vec3 uRimColorCool;
      uniform vec3 uRimColorWarm;

      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(max(1.0 - ndotv, 0.0001), 2.85);

        // Ánh phản chiếu lạnh ở vòm trên và ấm áp ánh đèn ở phần chân cầu
        float warmFactor = smoothstep(0.6, -1.8, vLocalPos.y);
        vec3 rimColor = mix(uRimColorCool, uRimColorWarm, warmFactor * 0.72);

        // Vệt phản quang pha lê mềm mại
        vec3 specDir1 = normalize(vec3(-0.48, 0.72, 0.5));
        vec3 H1 = normalize(specDir1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0001), 48.0) * 0.42;

        vec3 specDir2 = normalize(vec3(0.62, 0.32, 0.65));
        vec3 H2 = normalize(specDir2 + V);
        float spec2 = pow(max(dot(N, H2), 0.0001), 92.0) * 0.25;

        // Sương giá nhẹ ở viền cầu khi có bão tuyết
        float frostWave = sin(vLocalPos.x * 3.0 + uTime * 0.9) * cos(vLocalPos.y * 3.0 - uTime * 0.7);
        float frost = uBlizzard * fresnel * (0.28 + 0.12 * frostWave);

        vec3 color = rimColor * (fresnel * 0.68 + frost) + vec3(1.0, 0.97, 0.92) * (spec1 + spec2);
        float alpha = clamp(fresnel * 0.46 + spec1 * 0.5 + spec2 * 0.35 + frost * 0.35, 0.02, 0.78);

        gl_FragColor = vec4(color, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide
  });
}
