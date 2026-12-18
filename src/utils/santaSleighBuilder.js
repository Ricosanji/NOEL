import * as THREE from 'three';

function createReindeer({ isRudolph = false } = {}) {
  const group = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: '#704930', roughness: 0.72 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#c4a484', roughness: 0.8 });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: '#e8c781',
    roughness: 0.3,
    metalness: 0.72
  });

  // Thân & ngực
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.56), coatMat);
  torso.position.y = 0.28;
  group.add(torso);

  // Cổ & đầu
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.28, 7), coatMat);
  neck.position.set(0, 0.44, 0.24);
  neck.rotation.x = 0.38;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.26), coatMat);
  head.position.set(0, 0.56, 0.34);
  group.add(head);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.1), bellyMat);
  snout.position.set(0, 0.53, 0.48);
  group.add(snout);

  // Mũi đỏ phát sáng cho Rudolph dẫn đầu
  const noseMat = isRudolph
    ? new THREE.MeshStandardMaterial({
        color: '#ff3b5c',
        emissive: '#ff2b52',
        emissiveIntensity: 3.4
      })
    : new THREE.MeshStandardMaterial({ color: '#2b1b14', roughness: 0.5 });
  const nose = new THREE.Mesh(new THREE.SphereGeometry(isRudolph ? 0.048 : 0.032, 8, 8), noseMat);
  nose.position.set(0, 0.55, 0.54);
  group.add(nose);

  // Gạc vàng 2 bên
  [-1, 1].forEach((side) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.24, 5), antlerMat);
    stem.position.set(side * 0.07, 0.72, 0.3);
    stem.rotation.z = -side * 0.35;
    stem.rotation.x = -0.2;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.14, 5), antlerMat);
    branch.position.set(side * 0.11, 0.76, 0.34);
    branch.rotation.z = -side * 0.7;
    group.add(stem, branch);
  });

  // 4 chân khớp để phi nước đại mượt mà
  const legGeo = new THREE.CylinderGeometry(0.028, 0.022, 0.26, 6);
  legGeo.translate(0, -0.13, 0);
  const legCoords = [
    [-0.08, 0.22, 0.2],
    [0.08, 0.22, 0.2],
    [-0.08, 0.22, -0.2],
    [0.08, 0.22, -0.2]
  ];
  const legs = legCoords.map(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(lx, ly, lz);
    group.add(leg);
    return leg;
  });

  return { group, legs };
}

/**
 * Tạo Ông Già Noel cưỡi xe trượt tuyết cùng 4 chú tuần lộc bay theo cung đường 3D trên bầu trời đêm.
 */
export function buildSantaSleigh() {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#f2cc7e',
    emissive: '#8f651a',
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.88
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: '#a31b31',
    roughness: 0.34,
    metalness: 0.25
  });
  const furMat = new THREE.MeshStandardMaterial({ color: '#f7f4ec', roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f5cbb0', roughness: 0.65 });

  // 1. Xe trượt tuyết vàng & nhung đỏ
  const sleigh = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 1.05), crimsonMat);
  hull.position.y = 0.28;
  const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.14), crimsonMat);
  backRest.position.set(0, 0.56, -0.46);
  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 1.08), goldMat);
  goldTrim.position.y = 0.46;

  const runnerGeo = new THREE.BoxGeometry(0.05, 0.05, 1.38);
  const runL = new THREE.Mesh(runnerGeo, goldMat);
  runL.position.set(-0.34, 0.05, 0.08);
  const runR = runL.clone();
  runR.position.x = 0.34;

  // Đèn pha vàng mũi xe + ánh sáng ấm chiếu sáng Santa & tuần lộc
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffbf54', emissiveIntensity: 3.0 })
  );
  lamp.position.set(0, 0.34, 0.56);
  const sleighGlow = new THREE.PointLight('#ffd080', 1.45, 5.2, 1.6);
  sleighGlow.position.set(0, 0.65, 1.2);

  // Túi quà đầy ắp phía sau xe
  const sack = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.28, 1),
    new THREE.MeshStandardMaterial({ color: '#5c3b28', roughness: 0.85 })
  );
  sack.position.set(0, 0.58, -0.22);

  sleigh.add(hull, backRest, goldTrim, runL, runR, lamp, sleighGlow, sack);
  rig.add(sleigh);

  // 2. Ông Già Noel ngồi trên xe & vẫy tay
  const santa = new THREE.Group();
  santa.position.set(0, 0.5, 0.08);

  const coat = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.46, 10), crimsonMat);
  coat.position.y = 0.22;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skinMat);
  head.position.y = 0.52;
  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.22, 8), furMat);
  beard.rotation.x = Math.PI;
  beard.position.set(0, 0.44, 0.09);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 10), crimsonMat);
  hat.position.set(0, 0.71, -0.02);
  hat.rotation.x = -0.25;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), furMat);
  pom.position.set(0, 0.84, -0.07);

  const wavingArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.28, 7), crimsonMat);
  wavingArm.geometry.translate(0, 0.14, 0);
  wavingArm.position.set(0.18, 0.34, 0.02);

  santa.add(coat, head, beard, hat, pom, wavingArm);
  rig.add(santa);

  // 3. Đội hình 4 chú tuần lộc (2 hàng × 2 con) + dây cương vàng
  const reindeerTeam = [];
  const slots = [
    { x: -0.32, z: 1.45, phase: 0.0, rudolph: false },
    { x: 0.32, z: 1.45, phase: 1.6, rudolph: false },
    { x: -0.32, z: 2.55, phase: 0.8, rudolph: false },
    { x: 0.32, z: 2.55, phase: 2.4, rudolph: true }
  ];

  slots.forEach((sl) => {
    const deer = createReindeer({ isRudolph: sl.rudolph });
    deer.group.position.set(sl.x, 0.06, sl.z);
    rig.add(deer.group);
    reindeerTeam.push({ ...deer, phase: sl.phase, baseY: 0.06 });
  });

  // Dây cương vàng nối từ xe tới 2 hàng tuần lộc
  const reinPoints = [
    new THREE.Vector3(-0.22, 0.48, 0.45),
    new THREE.Vector3(-0.32, 0.42, 2.55),
    new THREE.Vector3(0.22, 0.48, 0.45),
    new THREE.Vector3(0.32, 0.42, 2.55)
  ];
  const reinGeo = new THREE.BufferGeometry().setFromPoints(reinPoints);
  const reinLines = new THREE.LineSegments(
    reinGeo,
    new THREE.LineBasicMaterial({ color: '#f5d488', transparent: true, opacity: 0.72 })
  );
  rig.add(reinLines);

  // Hit sphere lớn để người dùng chạm chúc điều ước khi Santa bay qua
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 10, 10),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitMesh.position.set(0, 0.5, 1.1);
  hitMesh.userData = { isSanta: true };
  rig.add(hitMesh);

  // Thu nhỏ gọn đẹp tương xứng với quả cầu tuyết & mặt trăng
  rig.scale.setScalar(0.46);

  // 4. Dải bụi sao ma thuật & tuyết tung dưới ván trượt (InstancedMesh)
  const trailCount = 160;
  const trailGeo = new THREE.SphereGeometry(0.055, 6, 6);
  const trailMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.88 });
  const trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, trailCount);
  trailMesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  const trailParticles = [];
  for (let i = 0; i < trailCount; i += 1) {
    dummy.position.set(0, -99, 0);
    dummy.scale.setScalar(0.001);
    dummy.updateMatrix();
    trailMesh.setMatrixAt(i, dummy.matrix);
    trailMesh.setColorAt(i, colorTmp.set(i % 3 === 0 ? '#78f2cc' : '#ffe59c'));
    trailParticles.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, life: 0, maxLife: 1.4 });
  }
  trailMesh.instanceMatrix.needsUpdate = true;
  if (trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true;
  root.add(trailMesh);

  // 5. Hai quỹ đạo bay: Quỹ đạo bầu trời trăng cực quang gốc + Chuyến bay đáp lướt mặt tuyết mượt mà
  const skyCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-15, 5.1, -17),
      new THREE.Vector3(-5.2, 6.0, -13),
      new THREE.Vector3(0.5, 6.5, -7.2),
      new THREE.Vector3(6.2, 6.1, -11),
      new THREE.Vector3(16, 7.6, -18)
    ],
    false,
    'centripetal',
    0.5
  );

  const snowLandingCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-14.5, 4.4, -10.5),
      new THREE.Vector3(-7.6, 1.5, 0.2),
      new THREE.Vector3(-4.2, -0.78, 4.2),
      new THREE.Vector3(-2.0, -1.06, 5.3),
      new THREE.Vector3(0.0, -1.08, 5.5),
      new THREE.Vector3(2.2, -1.04, 5.2),
      new THREE.Vector3(4.8, -0.52, 3.8),
      new THREE.Vector3(8.2, 2.3, -2.6),
      new THREE.Vector3(15.5, 6.6, -14.5)
    ],
    false,
    'centripetal',
    0.5
  );

  let passMode = 'sky'; // Luân phiên: 'sky' (gốc) <-> 'landing' (đáp lướt mặt tuyết)
  let flying = true;
  let flightT = 0.08;
  let cooldown = 0;
  let spawnAccum = 0;
  let bankAngle = 0;
  const posTmp = new THREE.Vector3();
  const lookTmp = new THREE.Vector3();
  const tanNow = new THREE.Vector3();
  const tanNext = new THREE.Vector3();

  const spawnParticle = (x, y, z, vx, vy, vz, gravity, maxLife, hex) => {
    for (let i = 0; i < trailCount; i += 1) {
      const tp = trailParticles[i];
      if (!tp.active) {
        tp.active = true;
        tp.x = x;
        tp.y = y;
        tp.z = z;
        tp.vx = vx;
        tp.vy = vy;
        tp.vz = vz;
        tp.gravity = gravity;
        tp.life = 0;
        tp.maxLife = maxLife;
        trailMesh.setColorAt(i, colorTmp.set(hex));
        if (trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true;
        return;
      }
    }
  };

  return {
    root,
    hitMesh,
    triggerPass() {
      flying = true;
      flightT = 0;
      cooldown = 0;
    },
    triggerWishBurst() {
      const origin = rig.visible ? posTmp : new THREE.Vector3(0, 1.0, 2.0);
      for (let k = 0; k < 26; k += 1) {
        const th = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 1.9;
        spawnParticle(
          origin.x,
          origin.y + 0.15,
          origin.z,
          Math.cos(th) * spd,
          0.7 + Math.random() * 1.4,
          Math.sin(th) * spd,
          1.35,
          1.1 + Math.random() * 0.6,
          k % 2 === 0 ? '#ffe9a8' : '#7ef5d4'
        );
      }
    },
    update(dt, elapsed) {
      if (flying) {
        const activeCurve = passMode === 'landing' ? snowLandingCurve : skyCurve;
        const baseSpeed = passMode === 'landing' ? 0.062 : 0.072;
        const skimFactor =
          passMode === 'landing' ? Math.exp(-Math.pow((flightT - 0.5) * 4.2, 2)) : 0;
        const speed = baseSpeed - skimFactor * 0.016;
        flightT += dt * speed;
        if (flightT >= 1.0) {
          flying = false;
          rig.visible = false;
          cooldown = 5.0;
          passMode = passMode === 'sky' ? 'landing' : 'sky';
        } else {
          rig.visible = true;
          activeCurve.getPointAt(flightT, posTmp);
          activeCurve.getTangentAt(flightT, tanNow);
          activeCurve.getTangentAt(Math.min(1, flightT + 0.03), tanNext);

          const fadeIn = Math.min(1, flightT / 0.05);
          const fadeOut = Math.min(1, (1 - flightT) / 0.05);
          const smoothScale = 0.46 * Math.min(fadeIn, fadeOut);
          rig.scale.setScalar(Math.max(0.02, smoothScale));

          rig.position.copy(posTmp);
          lookTmp.copy(posTmp).add(tanNow);
          rig.lookAt(lookTmp);

          // Nghiêng cánh nhẹ theo độ cong tiếp tuyến ngang
          const crossY = tanNow.z * tanNext.x - tanNow.x * tanNext.z;
          const maxBank = passMode === 'landing' ? 0.28 : 0.14;
          const targetBank = Math.max(-maxBank, Math.min(maxBank, crossY * 3.2));
          bankAngle += (targetBank - bankAngle) * Math.min(1, dt * 4.5);
          rig.rotateZ(bankAngle);

          // Vẫy tay & tuần lộc phi nước đại
          wavingArm.rotation.z = -0.55 + Math.sin(elapsed * 7.5) * 0.42;
          for (let i = 0; i < reindeerTeam.length; i += 1) {
            const d = reindeerTeam[i];
            const gallop = elapsed * 12.0 + d.phase;
            d.group.position.y = d.baseY + Math.sin(gallop) * 0.065;
            d.legs[0].rotation.x = Math.sin(gallop) * 0.65;
            d.legs[1].rotation.x = Math.sin(gallop + 0.6) * 0.65;
            d.legs[2].rotation.x = -Math.sin(gallop) * 0.65;
            d.legs[3].rotation.x = -Math.sin(gallop + 0.6) * 0.65;
          }

          // Rải bụi sao cực quang + bụi tuyết trắng khi chuyến bay đáp lướt mặt tuyết
          spawnAccum += dt;
          if (spawnAccum >= 0.038) {
            spawnAccum = 0;
            const isLowSnowSkim = passMode === 'landing' && posTmp.y < -0.25;
            if (isLowSnowSkim) {
              spawnParticle(
                posTmp.x + (Math.random() - 0.5) * 0.42,
                posTmp.y - 0.14,
                posTmp.z + (Math.random() - 0.5) * 0.3,
                (Math.random() - 0.5) * 0.65,
                0.55 + Math.random() * 0.75,
                (Math.random() - 0.5) * 0.5,
                1.45,
                0.95 + Math.random() * 0.45,
                '#eef7ff'
              );
            }
            spawnParticle(
              posTmp.x + (Math.random() - 0.5) * 0.35,
              posTmp.y + (Math.random() - 0.5) * 0.22,
              posTmp.z + (Math.random() - 0.5) * 0.35,
              (Math.random() - 0.5) * 0.35,
              -0.25 - Math.random() * 0.3,
              (Math.random() - 0.5) * 0.3,
              0.2,
              1.2 + Math.random() * 0.6,
              Math.random() < 0.35 ? '#78f2cc' : '#ffe59c'
            );
          }
        }
      } else {
        cooldown -= dt;
        if (cooldown <= 0) {
          flying = true;
          flightT = 0;
          bankAngle = 0;
        }
      }

      // Cập nhật bụi sao & tuyết tung
      let dirty = false;
      for (let i = 0; i < trailCount; i += 1) {
        const tp = trailParticles[i];
        if (!tp.active) continue;
        dirty = true;
        tp.life += dt;
        if (tp.life >= tp.maxLife) {
          tp.active = false;
          dummy.position.set(0, -99, 0);
          dummy.scale.setScalar(0.001);
          dummy.updateMatrix();
          trailMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        tp.vy -= tp.gravity * dt;
        tp.x += tp.vx * dt;
        tp.y += tp.vy * dt;
        tp.z += tp.vz * dt;
        const s = (1.0 - tp.life / tp.maxLife) * 1.1;
        dummy.position.set(tp.x, tp.y, tp.z);
        dummy.scale.setScalar(Math.max(0.01, s));
        dummy.updateMatrix();
        trailMesh.setMatrixAt(i, dummy.matrix);
      }
      if (dirty) trailMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    }
  };
}
