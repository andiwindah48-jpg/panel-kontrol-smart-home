import * as THREE from 'three';
import {
  createAcDisplayCanvas,
  createBalconyTileTexture,
  createRugTexture,
  createWoodFloorTexture,
  updateAcDisplayTexture,
} from './proceduralTextures';

export type TwinDeviceId = 'lampu1' | 'lampu2' | 'ac';

export interface TwinSceneHandles {
  rootGroup: THREE.Group;
  clickables: THREE.Object3D[];
  // Lampu 1 (Tall Corner Floor Lamp)
  lamp1Spot: THREE.SpotLight;
  lamp1Point: THREE.PointLight;
  lamp1ShadeMat: THREE.MeshStandardMaterial;
  lamp1BulbMat: THREE.MeshStandardMaterial;
  lamp1Group: THREE.Group;
  // Lampu 2 (Console Table Lamp)
  lamp2Spot: THREE.SpotLight;
  lamp2Point: THREE.PointLight;
  lamp2ShadeMat: THREE.MeshStandardMaterial;
  lamp2BulbMat: THREE.MeshStandardMaterial;
  // Split AC (on back-right wall facing +Z)
  acLouverPivot: THREE.Group;
  acAirflowGroup: THREE.Group;
  acAirStrips: THREE.Mesh[];
  acAirMat: THREE.MeshBasicMaterial;
  updateAcDisplay: (acOn: boolean, tempValue: number | null) => void;
  // Room ambient lighting
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  dispose: () => void;
}

export function buildRoomScene(maxAnisotropy: number): TwinSceneHandles {
  const rootGroup = new THREE.Group();
  const clickables: THREE.Object3D[] = [];

  const disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  } = {
    geometries: [],
    materials: [],
    textures: [],
  };

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.textures.push(t);
    return t;
  };

  // ================= LIGHTING =================
  const hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x1e293b, 0.16);
  rootGroup.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xe2e8f0, 0.24);
  sunLight.position.set(6.5, 9.0, 5.0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 24;
  sunLight.shadow.camera.left = -5.5;
  sunLight.shadow.camera.right = 5.5;
  sunLight.shadow.camera.top = 5.5;
  sunLight.shadow.camera.bottom = -5.5;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  rootGroup.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x94a3b8, 0.1);
  rimLight.position.set(-6, 4.5, 6);
  rootGroup.add(rimLight);

  // ================= ARCHITECTURE: LIVING ROOM + BALCONY (NO BOOKSHELVES / NO WALL HANGINGS) =================
  const roomW = 4.6;
  const roomD = 4.6;
  const wallH = 3.05;
  const wallT = 0.16;
  const balconyW = 1.65;

  const woodTex = trackTex(createWoodFloorTexture(maxAnisotropy));
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.52,
      metalness: 0.04,
    }),
  );

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4ede4,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const wallOuterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xded6cc,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );

  const slabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9bfb3,
      roughness: 0.75,
      metalness: 0.02,
    }),
  );

  const whiteTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.65,
    }),
  );

  // Living Room Floor Slab + Parquet Wood Top (X: [-2.3, 2.3], Z: [-2.3, 2.3])
  const mainSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW + wallT, 0.24, roomD + wallT)),
    slabMat,
  );
  mainSlab.position.set(-wallT / 2, -0.13, -wallT / 2);
  mainSlab.receiveShadow = true;
  rootGroup.add(mainSlab);

  const woodFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW, 0.025, roomD)),
    floorMat,
  );
  woodFloor.position.set(0, -0.002, 0);
  woodFloor.receiveShadow = true;
  rootGroup.add(woodFloor);

  // Balcony Floor Slab (X: [-3.95, -2.3], Z: [-2.3, 2.3])
  const balconyTex = trackTex(createBalconyTileTexture(maxAnisotropy));
  const balconySlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(balconyW, 0.24, roomD + wallT)),
    slabMat,
  );
  balconySlab.position.set(-roomW / 2 - wallT - balconyW / 2 + 0.08, -0.14, -wallT / 2);
  balconySlab.receiveShadow = true;
  rootGroup.add(balconySlab);

  const balconyFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(balconyW - 0.08, 0.02, roomD)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: balconyTex,
        roughness: 0.78,
      }),
    ),
  );
  balconyFloor.position.set(-roomW / 2 - wallT - (balconyW - 0.08) / 2 + 0.04, -0.015, 0);
  balconyFloor.receiveShadow = true;
  rootGroup.add(balconyFloor);

  // Back-Right Wall (Z = -roomD/2 - wallT/2, clean blank wall for AC — NO bookshelves, NO wall hangings)
  const rightWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW + wallT, wallH, wallT)),
    [wallOuterMat, wallOuterMat, wallOuterMat, wallOuterMat, wallMat, wallOuterMat],
  );
  rightWall.position.set(-wallT / 2, wallH / 2, -roomD / 2 - wallT / 2);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;
  rootGroup.add(rightWall);

  // Baseboard along Back-Right Wall
  const baseboardRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW, 0.1, 0.025)),
    whiteTrimMat,
  );
  baseboardRight.position.set(0, 0.05, -roomD / 2 + 0.012);
  rootGroup.add(baseboardRight);

  // Back-Left Wall (X = -roomW/2 - wallT/2) with Large Sliding Glass Balcony Door Opening
  // Door opening in Z: [-1.45, 1.45] (width 2.9), Y: [0.0, 2.5] (height 2.5)
  const leftWallUpper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(wallT, wallH - 2.5, roomD + wallT)),
    wallOuterMat,
  );
  leftWallUpper.position.set(-roomW / 2 - wallT / 2, 2.5 + (wallH - 2.5) / 2, -wallT / 2);
  leftWallUpper.castShadow = true;
  leftWallUpper.receiveShadow = true;
  rootGroup.add(leftWallUpper);

  const leftWallBackPillar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(wallT, 2.5, 0.9)),
    [wallMat, wallOuterMat, wallOuterMat, wallOuterMat, wallOuterMat, wallOuterMat],
  );
  leftWallBackPillar.position.set(-roomW / 2 - wallT / 2, 1.25, -roomD / 2 + 0.45 - wallT / 2);
  leftWallBackPillar.castShadow = true;
  leftWallBackPillar.receiveShadow = true;
  rootGroup.add(leftWallBackPillar);

  const leftWallFrontPillar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(wallT, 2.5, 0.85)),
    [wallMat, wallOuterMat, wallOuterMat, wallOuterMat, wallOuterMat, wallOuterMat],
  );
  leftWallFrontPillar.position.set(-roomW / 2 - wallT / 2, 1.25, roomD / 2 - 0.425);
  leftWallFrontPillar.castShadow = true;
  leftWallFrontPillar.receiveShadow = true;
  rootGroup.add(leftWallFrontPillar);

  // Sliding Glass Balcony Door Frame & Panes
  const doorFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.42,
      metalness: 0.45,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.1,
    }),
  );

  const doorX = -roomW / 2 - wallT / 2;
  const doorTopBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.06, 2.9)), doorFrameMat);
  doorTopBar.position.set(doorX, 2.47, 0);
  const doorBotBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.04, 2.9)), doorFrameMat);
  doorBotBar.position.set(doorX, 0.02, 0);
  rootGroup.add(doorTopBar, doorBotBar);

  // 2 Sliding Glass Door Panels (slightly offset along X for realistic overlap)
  for (let i = 0; i < 2; i++) {
    const zPos = i === 0 ? -0.72 : 0.68;
    const xPos = doorX + (i === 0 ? -0.02 : 0.02);
    const panelGroup = new THREE.Group();
    panelGroup.position.set(xPos, 1.25, zPos);

    const stileL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 2.44, 0.05)), doorFrameMat);
    stileL.position.set(0, 0, -0.72);
    const stileR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 2.44, 0.05)), doorFrameMat);
    stileR.position.set(0, 0, 0.72);
    const glassPane = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 2.4, 1.4)), glassMat);
    panelGroup.add(stileL, stileR, glassPane);
    rootGroup.add(panelGroup);
  }

  // ================= EXTERIOR BALCONY RAILING, PLANTERS & CHAIR =================
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.52,
      metalness: 0.35,
    }),
  );
  const balOuterX = -roomW / 2 - wallT - balconyW + 0.12;
  const balMinZ = -roomD / 2;
  const balMaxZ = roomD / 2;
  const railH = 1.05;

  // Top & Bottom Horizontal Rails along outer edge (X = balOuterX)
  const outerTopRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.07, 0.05, roomD)),
    railMat,
  );
  outerTopRail.position.set(balOuterX, railH, 0);
  outerTopRail.castShadow = true;
  rootGroup.add(outerTopRail);

  const outerBotRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 0.04, roomD)),
    railMat,
  );
  outerBotRail.position.set(balOuterX, 0.12, 0);
  rootGroup.add(outerBotRail);

  // Back & Front Return Rails
  for (const zEdge of [balMinZ + 0.03, balMaxZ - 0.03]) {
    const sideTop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(balconyW - 0.12, 0.05, 0.06)),
      railMat,
    );
    sideTop.position.set((balOuterX + doorX) / 2, railH, zEdge);
    const sideBot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(balconyW - 0.12, 0.04, 0.04)),
      railMat,
    );
    sideBot.position.set((balOuterX + doorX) / 2, 0.12, zEdge);
    rootGroup.add(sideTop, sideBot);
  }

  // Vertical Balusters
  const balusterGeo = trackGeo(new THREE.BoxGeometry(0.03, railH, 0.03));
  for (let z = balMinZ + 0.1; z <= balMaxZ - 0.05; z += 0.25) {
    const b = new THREE.Mesh(balusterGeo, railMat);
    b.position.set(balOuterX, railH / 2, z);
    b.castShadow = true;
    rootGroup.add(b);
  }
  for (let x = balOuterX + 0.22; x < doorX - 0.1; x += 0.25) {
    for (const zEdge of [balMinZ + 0.03, balMaxZ - 0.03]) {
      const b = new THREE.Mesh(balusterGeo, railMat);
      b.position.set(x, railH / 2, zEdge);
      rootGroup.add(b);
    }
  }

  // Balcony Wooden Planter Box on Railing + Foliage
  const planterWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xa1623b, roughness: 0.75 }),
  );
  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4d9e45, roughness: 0.62 }),
  );
  const darkLeafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2f7a38, roughness: 0.6 }),
  );

  const planterBox = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.9)),
    planterWoodMat,
  );
  planterBox.position.set(balOuterX + 0.14, railH - 0.12, 0.25);
  planterBox.castShadow = true;
  rootGroup.add(planterBox);

  const clusterGeo = trackGeo(new THREE.SphereGeometry(0.085, 8, 8));
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(clusterGeo, i % 2 === 0 ? leafMat : darkLeafMat);
    leaf.position.set(
      balOuterX + 0.14 + (i % 2 === 0 ? 0.03 : -0.02),
      railH + 0.03,
      -0.08 + i * 0.13,
    );
    leaf.scale.set(1.0, 0.85, 1.1);
    rootGroup.add(leaf);
  }

  // Terracotta Potted Plant on Balcony Floor
  const terraMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 }));
  const balPot = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.15, 0.11, 0.24, 14)),
    terraMat,
  );
  balPot.position.set(balOuterX + 0.45, 0.12, -1.1);
  balPot.castShadow = true;
  rootGroup.add(balPot);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const f = new THREE.Mesh(clusterGeo, leafMat);
    f.position.set(balOuterX + 0.45 + Math.cos(a) * 0.08, 0.34, -1.1 + Math.sin(a) * 0.08);
    f.scale.set(1.2, 0.7, 1.2);
    rootGroup.add(f);
  }

  // ================= LIVING ROOM FURNITURE =================
  // 1. Patterned Cream Woven Rug
  const rugTex = trackTex(createRugTexture(maxAnisotropy));
  const rugMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.65, 0.02, 2.35)),
    trackMat(new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.94 })),
  );
  rugMesh.position.set(-0.05, 0.015, 0.15);
  rugMesh.receiveShadow = true;
  rootGroup.add(rugMesh);

  const creamFabricMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1e8dc,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );
  const pillowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd99b72,
      roughness: 0.85,
    }),
  );
  const oakWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc98b52,
      roughness: 0.5,
      metalness: 0.04,
    }),
  );
  const whitePotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.42,
    }),
  );

  // 2. Cream 2-Seater Sofa (front-left of rug, facing into room toward coffee table & armchair)
  const sofaGroup = new THREE.Group();
  sofaGroup.position.set(-0.45, 0.025, 1.42);
  sofaGroup.rotation.y = Math.PI; // Backrest toward +Z, seats face -Z

  // 4 Tapered Wooden Legs
  const sLegGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.018, 0.14, 10));
  for (const [lx, lz] of [
    [-0.78, -0.34],
    [0.78, -0.34],
    [-0.78, 0.34],
    [0.78, 0.34],
  ] as const) {
    const leg = new THREE.Mesh(sLegGeo, oakWoodMat);
    leg.position.set(lx, 0.07, lz);
    leg.castShadow = true;
    sofaGroup.add(leg);
  }

  const sofaBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.72, 0.16, 0.82)),
    creamFabricMat,
  );
  sofaBase.position.set(0, 0.22, 0);
  sofaBase.castShadow = true;
  sofaBase.receiveShadow = true;
  sofaGroup.add(sofaBase);

  // Two Seat Cushions
  for (const cx of [-0.38, 0.38]) {
    const c = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.73, 0.14, 0.68)),
      creamFabricMat,
    );
    c.position.set(cx, 0.36, 0.04);
    c.castShadow = true;
    c.receiveShadow = true;
    sofaGroup.add(c);
  }

  // Backrest & Armrests
  const sofaBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.72, 0.5, 0.18)),
    creamFabricMat,
  );
  sofaBack.position.set(0, 0.52, -0.32);
  sofaBack.castShadow = true;
  sofaGroup.add(sofaBack);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.38, 0.82)),
      creamFabricMat,
    );
    arm.position.set(side * 0.78, 0.44, 0);
    arm.castShadow = true;
    sofaGroup.add(arm);

    const pillow = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.28, 0.26, 0.11)),
      pillowMat,
    );
    pillow.position.set(side * 0.55, 0.52, -0.14);
    pillow.rotation.z = side * 0.18;
    pillow.rotation.y = side * -0.25;
    pillow.castShadow = true;
    sofaGroup.add(pillow);
  }
  rootGroup.add(sofaGroup);

  // 3. Round Wooden Coffee Table in Center of Rug
  const coffeeGroup = new THREE.Group();
  coffeeGroup.position.set(-0.08, 0.025, 0.18);

  const tableTop = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 32)),
    oakWoodMat,
  );
  tableTop.position.set(0, 0.38, 0);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  coffeeGroup.add(tableTop);

  const ctLegGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.016, 0.38, 10));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(ctLegGeo, oakWoodMat);
    leg.position.set(Math.cos(a) * 0.3, 0.19, Math.sin(a) * 0.3);
    leg.castShadow = true;
    coffeeGroup.add(leg);
  }

  // Book + Coffee Mug + Tiny Plant on Coffee Table
  const bookMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.22, 0.032, 0.16)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xd6bfa6, roughness: 0.75 })),
  );
  bookMesh.position.set(0.14, 0.416, 0.12);
  bookMesh.rotation.y = 0.35;
  bookMesh.castShadow = true;
  coffeeGroup.add(bookMesh);

  const mugMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.04, 0.036, 0.07, 14)),
    whitePotMat,
  );
  mugMesh.position.set(-0.18, 0.435, -0.05);
  mugMesh.castShadow = true;
  coffeeGroup.add(mugMesh);

  const miniPot = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.048, 0.08, 14)),
    whitePotMat,
  );
  miniPot.position.set(0.02, 0.44, -0.14);
  coffeeGroup.add(miniPot);
  const miniLeaf = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 10, 8)), leafMat);
  miniLeaf.position.set(0.02, 0.51, -0.14);
  miniLeaf.scale.set(1.2, 0.7, 1.2);
  coffeeGroup.add(miniLeaf);
  rootGroup.add(coffeeGroup);

  // 4. Armchair + Matching Ottoman in Back-Left Corner
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-1.18, 0.025, -1.28);
  chairGroup.rotation.y = 0.55; // Angled toward coffee table

  for (const [lx, lz] of [
    [-0.32, -0.32],
    [0.32, -0.32],
    [-0.32, 0.32],
    [0.32, 0.32],
  ] as const) {
    const leg = new THREE.Mesh(sLegGeo, oakWoodMat);
    leg.position.set(lx, 0.07, lz);
    leg.castShadow = true;
    chairGroup.add(leg);
  }
  const acSeat = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.76, 0.2, 0.76)),
    creamFabricMat,
  );
  acSeat.position.set(0, 0.24, 0);
  acSeat.castShadow = true;
  chairGroup.add(acSeat);

  const acBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.76, 0.58, 0.18)),
    creamFabricMat,
  );
  acBack.position.set(0, 0.55, -0.3);
  acBack.rotation.x = -0.12;
  acBack.castShadow = true;
  chairGroup.add(acBack);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.14, 0.32, 0.72)),
      creamFabricMat,
    );
    arm.position.set(side * 0.32, 0.42, -0.02);
    arm.castShadow = true;
    chairGroup.add(arm);
  }
  const chairPillow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.26, 0.1)),
    creamFabricMat,
  );
  chairPillow.position.set(0, 0.46, -0.14);
  chairPillow.rotation.x = -0.22;
  chairGroup.add(chairPillow);
  rootGroup.add(chairGroup);

  // Ottoman in front of Armchair
  const ottomanGroup = new THREE.Group();
  ottomanGroup.position.set(-0.74, 0.025, -0.58);
  ottomanGroup.rotation.y = 0.55;
  for (const [lx, lz] of [
    [-0.22, -0.18],
    [0.22, -0.18],
    [-0.22, 0.18],
    [0.22, 0.18],
  ] as const) {
    const leg = new THREE.Mesh(sLegGeo, oakWoodMat);
    leg.position.set(lx, 0.07, lz);
    ottomanGroup.add(leg);
  }
  const ottoTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.56, 0.16, 0.46)),
    creamFabricMat,
  );
  ottoTop.position.set(0, 0.22, 0);
  ottoTop.castShadow = true;
  ottomanGroup.add(ottoTop);
  rootGroup.add(ottomanGroup);

  // 5. Low Wooden Media Console on Right-Front Edge (holds Lampu 2!)
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(1.52, 0.0, 0.86);

  const cLegGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.016, 0.14, 10));
  for (const [lx, lz] of [
    [-0.22, -0.62],
    [0.22, -0.62],
    [-0.22, 0.62],
    [0.22, 0.62],
  ] as const) {
    const leg = new THREE.Mesh(cLegGeo, oakWoodMat);
    leg.position.set(lx, 0.07, lz);
    leg.castShadow = true;
    consoleGroup.add(leg);
  }
  const consoleBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.54, 0.32, 1.38)),
    oakWoodMat,
  );
  consoleBody.position.set(0, 0.3, 0);
  consoleBody.castShadow = true;
  consoleBody.receiveShadow = true;
  consoleGroup.add(consoleBody);

  // Subtle recessed shelf detail on left face of console
  const shelfRecess = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.18, 0.62)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 })),
  );
  shelfRecess.position.set(-0.26, 0.3, -0.26);
  consoleGroup.add(shelfRecess);

  // Small Succulent Pot on Console
  const cPot = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.048, 0.09, 14)),
    whitePotMat,
  );
  cPot.position.set(0, 0.505, -0.42);
  consoleGroup.add(cPot);
  const cPlant = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 10, 8)), leafMat);
  cPlant.position.set(0, 0.57, -0.42);
  consoleGroup.add(cPlant);
  rootGroup.add(consoleGroup);

  // 6. Potted Plants (Monstera in Right Corner + Snake Plant near Sofa + Balcony Door Plant)
  const addPottedPlant = (x: number, z: number, scale: number, leafCount: number) => {
    const pg = new THREE.Group();
    pg.position.set(x, 0, z);
    const pot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16 * scale, 0.12 * scale, 0.26 * scale, 16)),
      whitePotMat,
    );
    pot.position.set(0, 0.13 * scale, 0);
    pot.castShadow = true;
    pg.add(pot);

    for (let i = 0; i < leafCount; i++) {
      const a = (i / leafCount) * Math.PI * 2;
      const stem = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.01 * scale, 0.012 * scale, 0.36 * scale, 6)),
        darkLeafMat,
      );
      stem.position.set(
        Math.cos(a) * 0.06 * scale,
        0.34 * scale,
        Math.sin(a) * 0.06 * scale,
      );
      stem.rotation.z = Math.cos(a) * -0.45;
      stem.rotation.x = Math.sin(a) * 0.45;
      pg.add(stem);

      const leaf = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.1 * scale, 10, 8)),
        i % 2 === 0 ? leafMat : darkLeafMat,
      );
      leaf.position.set(
        Math.cos(a) * 0.18 * scale,
        (0.45 + (i % 2) * 0.1) * scale,
        Math.sin(a) * 0.18 * scale,
      );
      leaf.scale.set(1.3, 0.25, 1.0);
      leaf.rotation.y = -a;
      leaf.castShadow = true;
      pg.add(leaf);
    }
    rootGroup.add(pg);
  };

  addPottedPlant(1.75, -1.65, 1.15, 7); // Monstera right corner
  addPottedPlant(0.48, 1.85, 0.88, 6);  // Plant front-right of sofa
  addPottedPlant(-1.88, 1.72, 0.95, 6); // Plant near balcony door

  // ================= LAMPU 1: TALL FLOOR STANDING LAMP (BACK CORNER) =================
  const lamp1Group = new THREE.Group();
  lamp1Group.position.set(-0.22, 0.0, -1.86);

  const lampBronzeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x78593c,
      roughness: 0.42,
      metalness: 0.55,
    }),
  );

  const l1Base = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.032, 24)),
    lampBronzeMat,
  );
  l1Base.position.set(0, 0.016, 0);
  l1Base.castShadow = true;
  lamp1Group.add(l1Base);

  const l1Pole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 1.48, 14)),
    lampBronzeMat,
  );
  l1Pole.position.set(0, 0.76, 0);
  l1Pole.castShadow = true;
  lamp1Group.add(l1Pole);

  const lamp1ShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfaf3e8,
      emissive: 0xffc875,
      emissiveIntensity: 0,
      roughness: 0.6,
      side: THREE.DoubleSide,
    }),
  );
  const l1Shade = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.26, 0.34, 8, 1, true)),
    lamp1ShadeMat,
  );
  l1Shade.position.set(0, 1.56, 0);
  l1Shade.castShadow = true;
  lamp1Group.add(l1Shade);

  const lamp1BulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xffbe55,
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );
  const l1Bulb = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.065, 16, 16)),
    lamp1BulbMat,
  );
  l1Bulb.position.set(0, 1.54, 0);
  lamp1Group.add(l1Bulb);

  const lamp1Point = new THREE.PointLight(0xffc26b, 0, 8.5, 1.15);
  lamp1Point.position.set(0, 1.5, 0.05);
  lamp1Group.add(lamp1Point);

  const lamp1Spot = new THREE.SpotLight(0xffc470, 0, 8.0, Math.PI / 2.1, 0.75, 1.15);
  lamp1Spot.position.set(0, 1.52, 0);
  lamp1Spot.target.position.set(-0.2, 0, 0.4);
  lamp1Spot.castShadow = true;
  lamp1Spot.shadow.mapSize.width = 512;
  lamp1Spot.shadow.mapSize.height = 512;
  lamp1Spot.shadow.bias = -0.0008;
  lamp1Group.add(lamp1Spot, lamp1Spot.target);

  const l1HitProxy = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.3, 0.3, 1.85, 12)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  l1HitProxy.position.set(0, 0.92, 0);
  l1HitProxy.userData.deviceId = 'lampu1';
  lamp1Group.add(l1HitProxy);
  clickables.push(l1HitProxy);

  rootGroup.add(lamp1Group);

  // ================= LAMPU 2: TABLE LAMP ON WOODEN MEDIA CONSOLE =================
  const lamp2Group = new THREE.Group();
  lamp2Group.position.set(1.52, 0.46, 1.24);

  const l2Base = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.085, 0.095, 0.025, 20)),
    lampBronzeMat,
  );
  l2Base.position.set(0, 0.012, 0);
  l2Base.castShadow = true;
  lamp2Group.add(l2Base);

  const l2Stem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 12)),
    lampBronzeMat,
  );
  l2Stem.position.set(0, 0.09, 0);
  lamp2Group.add(l2Stem);

  const lamp2ShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfaf3e8,
      emissive: 0xffc875,
      emissiveIntensity: 0,
      roughness: 0.58,
      side: THREE.DoubleSide,
    }),
  );
  const l2Shade = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 0.18, 20, 1, true)),
    lamp2ShadeMat,
  );
  l2Shade.position.set(0, 0.22, 0);
  l2Shade.castShadow = true;
  lamp2Group.add(l2Shade);

  const lamp2BulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xffbe55,
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );
  const l2Bulb = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.042, 14, 14)),
    lamp2BulbMat,
  );
  l2Bulb.position.set(0, 0.21, 0);
  lamp2Group.add(l2Bulb);

  const lamp2Point = new THREE.PointLight(0xffc26b, 0, 7.5, 1.15);
  lamp2Point.position.set(-0.08, 0.28, 0);
  lamp2Group.add(lamp2Point);

  const lamp2Spot = new THREE.SpotLight(0xffc470, 0, 7.0, Math.PI / 2.2, 0.75, 1.15);
  lamp2Spot.position.set(0, 0.24, 0);
  lamp2Spot.target.position.set(-0.8, -0.4, -0.5);
  lamp2Group.add(lamp2Spot, lamp2Spot.target);

  const l2HitProxy = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 12)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  l2HitProxy.position.set(0, 0.18, 0);
  l2HitProxy.userData.deviceId = 'lampu2';
  lamp2Group.add(l2HitProxy);
  clickables.push(l2HitProxy);

  rootGroup.add(lamp2Group);

  // ================= SPLIT AC ON CLEAN BACK-RIGHT WALL (FACING +Z) =================
  const acGroup = new THREE.Group();
  acGroup.position.set(0.88, 2.36, -roomD / 2 + 0.02);

  const acWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.28,
      metalness: 0.08,
    }),
  );

  // Curved Sleek Split-AC Profile Extruded Along X (so front face points toward +Z)
  const acProfile = new THREE.Shape();
  acProfile.moveTo(0, -0.18);
  acProfile.lineTo(0.27, -0.18);
  acProfile.quadraticCurveTo(0.32, -0.16, 0.325, -0.05);
  acProfile.quadraticCurveTo(0.33, 0.14, 0.25, 0.21);
  acProfile.lineTo(0, 0.21);
  acProfile.closePath();

  const acBodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(acProfile, {
      depth: 1.44,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 3,
    }),
  );
  // Rotate -90 deg around Y so +X becomes +Z (front face points +Z into living room!)
  acBodyGeo.translate(0, 0, -0.72);
  acBodyGeo.rotateY(-Math.PI / 2);

  const acBody = new THREE.Mesh(acBodyGeo, acWhiteMat);
  acBody.castShadow = true;
  acBody.receiveShadow = true;
  acGroup.add(acBody);

  // Sleek front accent trim line
  const acTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.4, 0.012, 0.01)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4 })),
  );
  acTrim.position.set(0, -0.07, 0.348);
  acGroup.add(acTrim);

  // Dark Recessed Vent Slot
  const acVentSlot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.3, 0.075, 0.055)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })),
  );
  acVentSlot.position.set(0, -0.155, 0.295);
  acGroup.add(acVentSlot);

  // Animated Pivoting Louver Flap (rotates around X to swing outward toward +Z)
  const acLouverPivot = new THREE.Group();
  acLouverPivot.position.set(0, -0.14, 0.325);
  const acLouverBlade = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.28, 0.065, 0.016)),
    acWhiteMat,
  );
  acLouverBlade.position.set(0, -0.028, 0);
  acLouverPivot.add(acLouverBlade);
  acGroup.add(acLouverPivot);

  // Dynamic Glowing LED Temperature Display on Right End of Front Face (+X end)
  const acDisp = createAcDisplayCanvas();
  trackTex(acDisp.texture);
  const acDisplayMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.23, 0.085)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: acDisp.texture,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    ),
  );
  acDisplayMesh.position.set(0.49, 0.04, 0.351);
  acGroup.add(acDisplayMesh);

  const updateAcDisplay = (acOn: boolean, tempValue: number | null) => {
    updateAcDisplayTexture(acDisp.ctx, acDisp.canvas, acDisp.texture, acOn, tempValue);
  };
  updateAcDisplay(true, 24.0);

  // Cool Airflow Ribbons blowing toward +Z and -Y into the room
  const acAirflowGroup = new THREE.Group();
  acAirflowGroup.position.set(0, -0.2, 0.35);
  const acAirMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  const acAirStrips: THREE.Mesh[] = [];
  const stripGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.014, 0.36));
  for (let i = 0; i < 6; i++) {
    const strip = new THREE.Mesh(stripGeo, acAirMat);
    const xOffset = -0.46 + i * 0.185;
    strip.position.set(xOffset, -0.08, 0.18);
    strip.rotation.x = 0.58;
    strip.userData.baseX = xOffset;
    strip.userData.phase = i * 0.45;
    acAirflowGroup.add(strip);
    acAirStrips.push(strip);
  }
  acGroup.add(acAirflowGroup);

  // Click hit proxy for AC
  const acHitProxy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.56, 0.54, 0.45)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  acHitProxy.position.set(0, 0, 0.18);
  acHitProxy.userData.deviceId = 'ac';
  acGroup.add(acHitProxy);
  clickables.push(acHitProxy);

  rootGroup.add(acGroup);

  const dispose = () => {
    disposables.geometries.forEach((g) => g.dispose());
    disposables.materials.forEach((m) => m.dispose());
    disposables.textures.forEach((t) => t.dispose());
  };

  return {
    rootGroup,
    clickables,
    lamp1Spot,
    lamp1Point,
    lamp1ShadeMat,
    lamp1BulbMat,
    lamp1Group,
    lamp2Spot,
    lamp2Point,
    lamp2ShadeMat,
    lamp2BulbMat,
    acLouverPivot,
    acAirflowGroup,
    acAirStrips,
    acAirMat,
    updateAcDisplay,
    hemiLight,
    sunLight,
    rimLight,
    dispose,
  };
}
