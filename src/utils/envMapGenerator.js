import * as THREE from 'three';

/**
 * Tạo PMREM environment map procedural (ánh cực quang + ánh trăng + ánh nến vàng)
 * giúp vật liệu PBR kim loại vàng, pha lê và kính phản chiếu chân thực không cần HDR ngoài.
 */
export function createNordicEnvMap(renderer) {
  if (!renderer) return null;
  let pmrem = null;
  const envScene = new THREE.Scene();

  try {
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    // Vòm nền tối Bắc Âu
    const domeGeo = new THREE.SphereGeometry(20, 24, 16);
    const domeMat = new THREE.MeshBasicMaterial({
      color: '#0b1733',
      side: THREE.BackSide
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));

    // Dải sáng cực quang xanh ngọc phía trên
    const auroraStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 6),
      new THREE.MeshBasicMaterial({ color: '#42f0c4', side: THREE.DoubleSide })
    );
    auroraStrip.position.set(0, 8, -10);
    auroraStrip.lookAt(0, 0, 0);
    envScene.add(auroraStrip);

    // Đốm sáng trăng lạnh
    const moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(2.5, 12, 12),
      new THREE.MeshBasicMaterial({ color: '#dceeff' })
    );
    moonDisc.position.set(-8, 10, -8);
    envScene.add(moonDisc);

    // Ánh phản xạ vàng ấm từ làng tuyết phía dưới
    const warmFloor = new THREE.Mesh(
      new THREE.CircleGeometry(14, 18),
      new THREE.MeshBasicMaterial({ color: '#f2be6b', side: THREE.DoubleSide })
    );
    warmFloor.rotation.x = -Math.PI / 2;
    warmFloor.position.set(0, -8, 0);
    envScene.add(warmFloor);

    const target = pmrem.fromScene(envScene, 0.04);

    // Dọn tài nguyên tạm ngay sau khi render PMREM
    envScene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    pmrem.dispose();

    return target.texture;
  } catch {
    if (pmrem) pmrem.dispose();
    return null;
  }
}
