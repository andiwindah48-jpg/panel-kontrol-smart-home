import * as THREE from 'three';
import {
  createAcDisplayCanvas,
  createLaptopScreenTexture,
  createRugTexture,
  createWindowBackdropTexture,
  createWoodFloorTexture,
  updateAcDisplayTexture,
} from './proceduralTextures';

export type TwinDeviceId = 'lampu1' | 'lampu2' | 'ac';

export interface TwinSceneHandles {
  rootGroup: THREE.Group;
  clickables: THREE.Object3D[];
  // Lampu 1 (Desk Lamp)
  lamp1Spot: THREE.SpotLight;
  lamp1PointBounce: THREE.PointLight;
  lamp1BulbMat: THREE.MeshStandardMaterial;
  lamp1ArmUpperGroup: THREE.Group;
  // Lampu 2 (Floor Corner Lamp)
  lamp2Spot: THREE.SpotLight;
  lamp2Point: THREE.PointLight;
  lamp2ShadeMat: THREE.MeshStandardMaterial;
  lamp2BulbMat: THREE.MeshStandardMaterial;
  // Split AC
  acLouverPivot: THREE.Group;
  acAirflowGroup: THREE.Group;
  acAirStrips: THREE.Mesh[];
  acAirMat: THREE.MeshBasicMaterial;
  updateAcDisplay: (acOn: boolean, tempValue: number | null) => void;
  // Room ambient fill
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
  const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e293b, 0.16);
  rootGroup.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xcbd5e1, 0.24);
  sunLight.position.set(6.5, 8.5, 4.5);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 22;
  sunLight.shadow.camera.left = -4.5;
  sunLight.shadow.camera.right = 4.5;
  sunLight.shadow.camera.top = 4.5;
  sunLight.shadow.camera.bottom = -4.5;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.02;
  rootGroup.add(sunLight);

  // Subtle cool rim fill from front-left
  const rimLight = new THREE.DirectionalLight(0x94a3b8, 0.1);
  rimLight.position.set(-5, 4, 6);
  rootGroup.add(rimLight);

  // ================= ROOM ARCHITECTURE (NO BOOKSHELVES, NO WALL HANGINGS) =================
  const roomW = 4.6;
  const roomD = 4.6;
  const wallH = 3.1;
  const wallT = 0.16;

  const woodTex = trackTex(createWoodFloorTexture(maxAnisotropy));
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.55,
      metalness: 0.05,
    }),
  );

  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4ebe2,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const cutawayTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.65,
      metalness: 0.1,
    }),
  );

  const baseboardMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd98a3c,
      roughness: 0.6,
      metalness: 0.05,
    }),
  );

  // Floor Slab (top surface at y = 0)
  const floorBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW + wallT * 2, 0.16, roomD + wallT * 2)),
    cutawayTrimMat,
  );
  floorBase.position.set(-wallT / 2, -0.09, -wallT / 2);
  floorBase.receiveShadow = true;
  rootGroup.add(floorBase);

  const woodFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW, 0.02, roomD)),
    floorMat,
  );
  woodFloor.position.set(0, -0.005, 0);
  woodFloor.receiveShadow = true;
  rootGroup.add(woodFloor);

  // Back-Left Wall (along Z = -roomD/2)
  const backWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW + wallT, wallH, wallT)),
    [cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, wallMat, cutawayTrimMat],
  );
  backWall.position.set(-wallT / 2, wallH / 2, -roomD / 2 - wallT / 2);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  rootGroup.add(backWall);

  // Back-Right Wall with Window Opening (along X = +roomW/2? Let's place window on X = +roomW/2 or Z?)
  // Wait: In isometric view from (+X, +Y, +Z) looking toward (0, 0, 0):
  // Back-left wall is at Z = -roomD/2 (faces +Z toward viewer).
  // Back-right wall is at X = +roomW/2? No! Looking from (+X, +Y, +Z):
  // -Z wall is on the back-left, -X wall is on the back-right! Wait: let's check coordinate orientation!
  // If camera is at (+6.2, +5.2, +6.2) looking at (0, 1.0, 0):
  //   +X goes down-right, -X goes back-left!
  //   +Z goes down-left, -Z goes back-right!
  // So the two visible back corner walls are:
  //   Left back wall: X = -roomW/2 (facing +X, where AC & Desk go!)
  //   Right back wall: Z = -roomD/2 (facing +Z, where the Window goes!)
  // Let's verify:
  // From camera (+6, +5, +6) looking at (0, 1, 0):
  //   Screen-left is (-X, +Z) direction; Back-left wall is at X = -roomW/2, facing +X!
  //   Screen-right is (+X, -Z) direction; Back-right wall is at Z = -roomD/2, facing +Z!
  // YES! Putting the AC & Desk against X = -roomW/2 (back-left wall) and the Window on Z = -roomD/2 (back-right wall)
  // matches the exact isometric composition of the reference image!

  // Rebuild walls cleanly with that exact coordinate alignment:
  rootGroup.remove(backWall);

  // 1. Back-Left Wall (X = -roomW/2 - wallT/2, runs along Z) -> AC & Desk wall
  const leftWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(wallT, wallH, roomD + wallT)),
    [wallMat, cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, cutawayTrimMat],
  );
  leftWall.position.set(-roomW / 2 - wallT / 2, wallH / 2, -wallT / 2);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;
  rootGroup.add(leftWall);

  // 2. Back-Right Wall (Z = -roomD/2 - wallT/2, runs along X) -> Window wall (4 clean segments around window opening)
  // Window opening in X: [-0.95, 1.15] (width 2.1), Y: [1.05, 2.55] (height 1.5)
  const rightWallLower = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW, 1.05, wallT)),
    [cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, wallMat, cutawayTrimMat],
  );
  rightWallLower.position.set(0, 1.05 / 2, -roomD / 2 - wallT / 2);
  rightWallLower.receiveShadow = true;
  rootGroup.add(rightWallLower);

  const rightWallUpper = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW, wallH - 2.55, wallT)),
    [cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, wallMat, cutawayTrimMat],
  );
  rightWallUpper.position.set(0, 2.55 + (wallH - 2.55) / 2, -roomD / 2 - wallT / 2);
  rightWallUpper.receiveShadow = true;
  rootGroup.add(rightWallUpper);

  // Left pillar of right wall (from -2.3 to -0.95 => width 1.35)
  const rightWallLeftPillar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.35, 1.5, wallT)),
    [cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, wallMat, cutawayTrimMat],
  );
  rightWallLeftPillar.position.set(-roomW / 2 + 1.35 / 2, 1.8, -roomD / 2 - wallT / 2);
  rightWallLeftPillar.receiveShadow = true;
  rootGroup.add(rightWallLeftPillar);

  // Right pillar of right wall (from 1.15 to 2.3 => width 1.15)
  const rightWallRightPillar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.15, 1.5, wallT)),
    [cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, cutawayTrimMat, wallMat, cutawayTrimMat],
  );
  rightWallRightPillar.position.set(roomW / 2 - 1.15 / 2, 1.8, -roomD / 2 - wallT / 2);
  rightWallRightPillar.receiveShadow = true;
  rootGroup.add(rightWallRightPillar);

  // Wooden Baseboards along both back walls
  const baseboardLeft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.03, 0.1, roomD)),
    baseboardMat,
  );
  baseboardLeft.position.set(-roomW / 2 + 0.015, 0.05, 0);
  rootGroup.add(baseboardLeft);

  const baseboardRight = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(roomW, 0.1, 0.03)),
    baseboardMat,
  );
  baseboardRight.position.set(0, 0.05, -roomD / 2 + 0.015);
  rootGroup.add(baseboardRight);

  // ================= WINDOW + BLINDS ON BACK-RIGHT WALL =================
  const windowGroup = new THREE.Group();
  const winCenterX = 0.1;
  const winCenterY = 1.8;
  const winW = 2.1;
  const winH = 1.5;
  const winZ = -roomD / 2;

  const winFrameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.45,
    }),
  );

  // Sky + Foliage Backdrop behind glass
  const winBackdropTex = trackTex(createWindowBackdropTexture(maxAnisotropy));
  const winBackdrop = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(winW - 0.08, winH - 0.08)),
    trackMat(new THREE.MeshBasicMaterial({ map: winBackdropTex })),
  );
  winBackdrop.position.set(winCenterX, winCenterY, winZ - 0.08);
  windowGroup.add(winBackdrop);

  // Outer Window Frame Bars + Center Mullion
  const frameDepth = 0.12;
  const topFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW, 0.06, frameDepth)), winFrameMat);
  topFrame.position.set(winCenterX, winCenterY + winH / 2 - 0.03, winZ - 0.04);
  const botFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(winW, 0.06, frameDepth + 0.04)), winFrameMat);
  botFrame.position.set(winCenterX, winCenterY - winH / 2 + 0.03, winZ - 0.02);
  const leftFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, winH, frameDepth)), winFrameMat);
  leftFrame.position.set(winCenterX - winW / 2 + 0.03, winCenterY, winZ - 0.04);
  const rightFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, winH, frameDepth)), winFrameMat);
  rightFrame.position.set(winCenterX + winW / 2 - 0.03, winCenterY, winZ - 0.04);
  const midMullion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, winH - 0.08, frameDepth * 0.85)), winFrameMat);
  midMullion.position.set(winCenterX, winCenterY, winZ - 0.04);
  windowGroup.add(topFrame, botFrame, leftFrame, rightFrame, midMullion);

  // Pleated Slate Blinds at top of window
  const blindMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.72,
      metalness: 0.12,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(winW + 0.12, 0.075, 0.09)),
      blindMat,
    );
    slat.position.set(winCenterX, winCenterY + winH / 2 + 0.08 - i * 0.08, winZ + 0.05);
    slat.rotation.x = 0.18;
    slat.castShadow = true;
    windowGroup.add(slat);
  }
  // Pull cord on right side of blinds
  const cord = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.55, 8)),
    blindMat,
  );
  cord.position.set(winCenterX + winW / 2 + 0.03, winCenterY + 0.45, winZ + 0.06);
  const cordBead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.022, 10, 10)), blindMat);
  cordBead.position.set(winCenterX + winW / 2 + 0.03, winCenterY + 0.17, winZ + 0.06);
  windowGroup.add(cord, cordBead);
  rootGroup.add(windowGroup);

  // ================= CHARCOAL WOVEN AREA RUG =================
  const rugTex = trackTex(createRugTexture(maxAnisotropy));
  const rugMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.55, 0.02, 2.25)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: rugTex,
        roughness: 0.94,
        metalness: 0.0,
      }),
    ),
  );
  rugMesh.position.set(0.35, 0.015, 0.3);
  rugMesh.receiveShadow = true;
  rootGroup.add(rugMesh);

  // ================= MINIMALIST DESK & ACCESSORIES =================
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-1.62, 0, -0.35);

  const deskW = 1.05; // along X
  const deskD = 2.2;  // along Z
  const deskH = 0.78;
  const topThickness = 0.055;

  const deskWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6a152,
      roughness: 0.46,
      metalness: 0.04,
    }),
  );
  const whiteMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.32,
      metalness: 0.25,
    }),
  );

  const deskTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(deskW, topThickness, deskD)),
    deskWoodMat,
  );
  deskTop.position.set(0, deskH - topThickness / 2, 0);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  // Apron trim under tabletop
  const deskApron = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(deskW - 0.12, 0.06, deskD - 0.16)),
    deskWoodMat,
  );
  deskApron.position.set(0, deskH - topThickness - 0.03, 0);
  deskGroup.add(deskApron);

  // 4 Minimalist White Legs
  const legGeo = trackGeo(new THREE.BoxGeometry(0.065, deskH - topThickness, 0.065));
  const legOffsets: [number, number][] = [
    [-deskW / 2 + 0.07, -deskD / 2 + 0.08],
    [deskW / 2 - 0.07, -deskD / 2 + 0.08],
    [-deskW / 2 + 0.07, deskD / 2 - 0.08],
    [deskW / 2 - 0.07, deskD / 2 - 0.08],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(legGeo, whiteMetalMat);
    leg.position.set(lx, (deskH - topThickness) / 2, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    deskGroup.add(leg);
  }
  rootGroup.add(deskGroup);

  const deskSurfaceY = deskH;

  // Laptop on center of desk (facing +X toward chair)
  const laptopGroup = new THREE.Group();
  laptopGroup.position.set(-1.55, deskSurfaceY, -0.35);
  laptopGroup.rotation.y = Math.PI / 2; // faces +X

  const laptopChassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.72,
    }),
  );
  const laptopBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.52, 0.018, 0.36)),
    laptopChassisMat,
  );
  laptopBase.position.set(0, 0.009, 0);
  laptopBase.castShadow = true;
  laptopGroup.add(laptopBase);

  const keyboardPad = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.44, 0.004, 0.18)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 })),
  );
  keyboardPad.position.set(0, 0.019, -0.04);
  laptopGroup.add(keyboardPad);

  const screenPivot = new THREE.Group();
  screenPivot.position.set(0, 0.018, -0.175);
  screenPivot.rotation.x = -0.32;
  const screenLid = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.52, 0.34, 0.012)),
    laptopChassisMat,
  );
  screenLid.position.set(0, 0.17, 0);
  screenLid.castShadow = true;
  screenPivot.add(screenLid);

  const laptopTex = trackTex(createLaptopScreenTexture(maxAnisotropy));
  const screenDisplay = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.48, 0.3)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: laptopTex,
        emissiveMap: laptopTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.42,
        roughness: 0.2,
      }),
    ),
  );
  screenDisplay.position.set(0, 0.17, 0.007);
  screenPivot.add(screenDisplay);
  laptopGroup.add(screenPivot);
  rootGroup.add(laptopGroup);

  // Pencil Cup + Colored Pencils
  const cupGroup = new THREE.Group();
  cupGroup.position.set(-1.75, deskSurfaceY, 0.24);
  const cupMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.052, 0.048, 0.12, 18)),
    whiteMetalMat,
  );
  cupMesh.position.set(0, 0.06, 0);
  cupMesh.castShadow = true;
  cupGroup.add(cupMesh);

  const pencilColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b];
  pencilColors.forEach((col, i) => {
    const pencil = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.17, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })),
    );
    const angle = (i / pencilColors.length) * Math.PI * 2;
    pencil.position.set(Math.cos(angle) * 0.018, 0.095, Math.sin(angle) * 0.018);
    pencil.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.1;
    cupGroup.add(pencil);
  });
  rootGroup.add(cupGroup);

  // Small Potted Green Plant on far corner of desk
  const plantGroup = new THREE.Group();
  plantGroup.position.set(-1.72, deskSurfaceY, -1.16);
  const potMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.095, 0.075, 0.14, 18)),
    whiteMetalMat,
  );
  potMesh.position.set(0, 0.07, 0);
  potMesh.castShadow = true;
  plantGroup.add(potMesh);

  const soilMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 0.02, 16)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.9 })),
  );
  soilMesh.position.set(0, 0.135, 0);
  plantGroup.add(soilMesh);

  const leafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.55,
      metalness: 0.02,
    }),
  );
  const leafGeo = trackGeo(new THREE.SphereGeometry(0.055, 10, 8));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    const layer = i % 2 === 0 ? 0.21 : 0.27;
    const radius = i % 2 === 0 ? 0.07 : 0.04;
    leaf.position.set(Math.cos(a) * radius, layer, Math.sin(a) * radius);
    leaf.scale.set(1.2, 0.65, 0.9);
    leaf.rotation.y = -a;
    leaf.castShadow = true;
    plantGroup.add(leaf);
  }
  rootGroup.add(plantGroup);

  // ================= ERGONOMIC BLACK MESH OFFICE CHAIR =================
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-0.55, 0.025, -0.3);
  chairGroup.rotation.y = -Math.PI / 2 + 0.18; // faces desk

  const chairBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.18,
    }),
  );
  const chairMeshMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.85,
      metalness: 0.08,
    }),
  );

  // 5-Star Base & Casters
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.045, 0.035, 0.34)),
      chairBlackMat,
    );
    leg.position.set(Math.sin(angle) * 0.16, 0.055, Math.cos(angle) * 0.16);
    leg.rotation.y = angle;
    leg.castShadow = true;
    chairGroup.add(leg);

    const caster = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.032, 12)),
      chairBlackMat,
    );
    caster.rotation.z = Math.PI / 2;
    caster.position.set(Math.sin(angle) * 0.31, 0.028, Math.cos(angle) * 0.31);
    chairGroup.add(caster);
  }

  // Pneumatic Column
  const stem = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.36, 14)),
    chairBlackMat,
  );
  stem.position.set(0, 0.24, 0);
  chairGroup.add(stem);

  // Rounded Beveled Seat Cushion
  const seatShape = new THREE.Shape();
  const sw = 0.23;
  const sd = 0.22;
  const sr = 0.05;
  seatShape.moveTo(-sw + sr, -sd);
  seatShape.lineTo(sw - sr, -sd);
  seatShape.quadraticCurveTo(sw, -sd, sw, -sd + sr);
  seatShape.lineTo(sw, sd - sr);
  seatShape.quadraticCurveTo(sw, sd, sw - sr, sd);
  seatShape.lineTo(-sw + sr, sd);
  seatShape.quadraticCurveTo(-sw, sd, -sw, sd - sr);
  seatShape.lineTo(-sw, -sd + sr);
  seatShape.quadraticCurveTo(-sw, -sd, -sw + sr, -sd);

  const seatGeo = trackGeo(
    new THREE.ExtrudeGeometry(seatShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.018,
      bevelSegments: 3,
    }),
  );
  seatGeo.rotateX(Math.PI / 2);
  const seat = new THREE.Mesh(seatGeo, chairMeshMat);
  seat.position.set(0, 0.47, 0);
  seat.castShadow = true;
  chairGroup.add(seat);

  // Backrest Spine + Contoured Beveled Mesh Backrest
  const spine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.06, 0.46, 0.045)),
    chairBlackMat,
  );
  spine.position.set(0, 0.64, 0.24);
  spine.rotation.x = 0.12;
  chairGroup.add(spine);

  const backShape = new THREE.Shape();
  const bw = 0.21;
  const bh = 0.24;
  const br = 0.06;
  backShape.moveTo(-bw + br, -bh);
  backShape.lineTo(bw - br, -bh);
  backShape.quadraticCurveTo(bw, -bh, bw, -bh + br);
  backShape.lineTo(bw, bh - br);
  backShape.quadraticCurveTo(bw, bh, bw - br, bh);
  backShape.lineTo(-bw + br, bh);
  backShape.quadraticCurveTo(-bw, bh, -bw, bh - br);
  backShape.lineTo(-bw, -bh + br);
  backShape.quadraticCurveTo(-bw, -bh, -bw + br, -bh);

  const backGeo = trackGeo(
    new THREE.ExtrudeGeometry(backShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 3,
    }),
  );
  const backrest = new THREE.Mesh(backGeo, chairMeshMat);
  backrest.position.set(0, 0.81, 0.22);
  backrest.rotation.x = 0.1;
  backrest.castShadow = true;
  chairGroup.add(backrest);

  // Armrests
  for (const side of [-1, 1]) {
    const armPost = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.035, 0.2, 0.04)),
      chairBlackMat,
    );
    armPost.position.set(side * 0.26, 0.54, 0.03);
    const armPad = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.065, 0.03, 0.26)),
      chairBlackMat,
    );
    armPad.position.set(side * 0.26, 0.65, 0.01);
    chairGroup.add(armPost, armPad);
  }
  rootGroup.add(chairGroup);

  // ================= LAMPU 1: ARTICULATED BLACK DESK LAMP =================
  const lamp1Group = new THREE.Group();
  lamp1Group.position.set(-1.76, deskSurfaceY, 0.56);

  const lampBlackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.36,
      metalness: 0.65,
    }),
  );
  const lamp1BulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xffb347,
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );

  // Base
  const l1Base = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.12, 0.135, 0.032, 24)),
    lampBlackMat,
  );
  l1Base.position.set(0, 0.016, 0);
  l1Base.castShadow = true;
  l1Base.userData.deviceId = 'lampu1';
  lamp1Group.add(l1Base);

  // Lower Arm
  const l1ArmLower = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 12)),
    lampBlackMat,
  );
  l1ArmLower.position.set(-0.04, 0.18, -0.02);
  l1ArmLower.rotation.z = 0.26;
  l1ArmLower.castShadow = true;
  l1ArmLower.userData.deviceId = 'lampu1';
  lamp1Group.add(l1ArmLower);

  // Upper Arm + Shade Group (animated slightly on toggle!)
  const lamp1ArmUpperGroup = new THREE.Group();
  lamp1ArmUpperGroup.position.set(-0.08, 0.33, -0.02);

  const l1Knuckle = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.024, 14, 14)),
    lampBlackMat,
  );
  l1Knuckle.userData.deviceId = 'lampu1';
  lamp1ArmUpperGroup.add(l1Knuckle);

  const l1ArmUpper = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.3, 12)),
    lampBlackMat,
  );
  l1ArmUpper.position.set(0.11, 0.11, -0.04);
  l1ArmUpper.rotation.z = -0.78;
  l1ArmUpper.rotation.y = 0.25;
  l1ArmUpper.castShadow = true;
  l1ArmUpper.userData.deviceId = 'lampu1';
  lamp1ArmUpperGroup.add(l1ArmUpper);

  // Conical Lamp Shade + Top Socket Cap
  const l1Shade = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.115, 0.17, 24, 1, true)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.36,
        metalness: 0.65,
        side: THREE.DoubleSide,
      }),
    ),
  );
  l1Shade.position.set(0.24, 0.17, -0.09);
  l1Shade.rotation.z = -0.55;
  l1Shade.rotation.x = 0.25;
  l1Shade.castShadow = true;
  l1Shade.userData.deviceId = 'lampu1';
  lamp1ArmUpperGroup.add(l1Shade);

  const l1ShadeCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.048, 0.055, 18)),
    lampBlackMat,
  );
  l1ShadeCap.position.set(0.195, 0.235, -0.072);
  l1ShadeCap.rotation.z = -0.55;
  l1ShadeCap.rotation.x = 0.25;
  l1ShadeCap.castShadow = true;
  l1ShadeCap.userData.deviceId = 'lampu1';
  lamp1ArmUpperGroup.add(l1ShadeCap);

  // Glowing Bulb Sphere inside Shade
  const l1Bulb = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.046, 16, 16)),
    lamp1BulbMat,
  );
  l1Bulb.position.set(0.26, 0.13, -0.1);
  l1Bulb.userData.deviceId = 'lampu1';
  lamp1ArmUpperGroup.add(l1Bulb);

  // SpotLight projecting warm cone onto desk & surrounding room with shadows
  const lamp1Spot = new THREE.SpotLight(0xffbe6b, 0, 7.5, Math.PI / 2.2, 0.72, 1.15);
  lamp1Spot.position.set(0.26, 0.14, -0.1);
  lamp1Spot.target.position.set(0.55, -0.6, -0.35);
  lamp1Spot.castShadow = true;
  lamp1Spot.shadow.mapSize.width = 512;
  lamp1Spot.shadow.mapSize.height = 512;
  lamp1Spot.shadow.bias = -0.0008;
  lamp1ArmUpperGroup.add(lamp1Spot, lamp1Spot.target);

  // Warm ambient bounce illuminating desk, wall, chair & nearby floor when Lampu 1 is ON
  const lamp1PointBounce = new THREE.PointLight(0xffb85c, 0, 7.2, 1.15);
  lamp1PointBounce.position.set(0.48, 0.22, -0.2);
  lamp1ArmUpperGroup.add(lamp1PointBounce);

  // Click hit proxy for Lampu 1
  const l1HitProxy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.62, 0.38)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  l1HitProxy.position.set(0.08, 0.3, -0.04);
  l1HitProxy.userData.deviceId = 'lampu1';
  lamp1Group.add(l1HitProxy);
  clickables.push(l1HitProxy);

  lamp1Group.add(lamp1ArmUpperGroup);
  rootGroup.add(lamp1Group);

  // ================= LAMPU 2: MINIMALIST CORNER FLOOR LAMP =================
  // Grounded cleanly on floor in back-right corner (no wall hanging, no bookshelf)
  const lamp2Group = new THREE.Group();
  lamp2Group.position.set(1.75, 0.0, -1.78);

  const l2Base = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.19, 0.21, 0.036, 24)),
    lampBlackMat,
  );
  l2Base.position.set(0, 0.018, 0);
  l2Base.castShadow = true;
  lamp2Group.add(l2Base);

  const l2Pole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.02, 0.022, 1.82, 16)),
    lampBlackMat,
  );
  l2Pole.position.set(0, 0.93, 0);
  l2Pole.castShadow = true;
  lamp2Group.add(l2Pole);

  const lamp2ShadeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xffd28a,
      emissiveIntensity: 0,
      roughness: 0.55,
      metalness: 0.05,
      side: THREE.DoubleSide,
    }),
  );

  const l2Shade = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.3, 28, 1, true)),
    lamp2ShadeMat,
  );
  l2Shade.position.set(0, 1.88, 0);
  l2Shade.castShadow = true;
  lamp2Group.add(l2Shade);

  const lamp2BulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xffc069,
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );
  const l2Bulb = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.065, 16, 16)),
    lamp2BulbMat,
  );
  l2Bulb.position.set(0, 1.86, 0);
  lamp2Group.add(l2Bulb);

  const lamp2Point = new THREE.PointLight(0xffc573, 0, 8.2, 1.2);
  lamp2Point.position.set(0, 1.82, 0);
  lamp2Group.add(lamp2Point);

  const lamp2Spot = new THREE.SpotLight(0xffc573, 0, 7.5, Math.PI / 2.2, 0.75, 1.2);
  lamp2Spot.position.set(0, 1.82, 0);
  lamp2Spot.target.position.set(0, 0, 0);
  lamp2Group.add(lamp2Spot, lamp2Spot.target);

  const l2HitProxy = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 2.08, 12)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  l2HitProxy.position.set(0, 1.04, 0);
  l2HitProxy.userData.deviceId = 'lampu2';
  lamp2Group.add(l2HitProxy);
  clickables.push(l2HitProxy);

  rootGroup.add(lamp2Group);

  // ================= WALL-MOUNTED SPLIT AC ON BACK-LEFT WALL =================
  const acGroup = new THREE.Group();
  acGroup.position.set(-roomW / 2 + 0.02, 2.38, -0.35);

  const acWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.28,
      metalness: 0.08,
    }),
  );

  // Curved Sleek Split-AC Profile Extruded Along Z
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
  acBodyGeo.translate(0, 0, -0.72);
  const acBody = new THREE.Mesh(acBodyGeo, acWhiteMat);
  acBody.castShadow = true;
  acBody.receiveShadow = true;
  acGroup.add(acBody);

  // Sleek subtle accent line on front panel
  const acTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.01, 0.012, 1.4)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4 })),
  );
  acTrim.position.set(0.348, -0.07, 0);
  acGroup.add(acTrim);

  // Dark Recessed Vent Slot
  const acVentSlot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.055, 0.075, 1.3)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })),
  );
  acVentSlot.position.set(0.295, -0.155, 0);
  acGroup.add(acVentSlot);

  // Animated Pivoting Louver Flap (rotates around Z to swing outward toward +X)
  const acLouverPivot = new THREE.Group();
  acLouverPivot.position.set(0.325, -0.14, 0);
  const acLouverBlade = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.016, 0.065, 1.28)),
    acWhiteMat,
  );
  acLouverBlade.position.set(0, -0.028, 0);
  acLouverPivot.add(acLouverBlade);
  acGroup.add(acLouverPivot);

  // Dynamic Glowing LED Temperature Display on Right End of Front Face (closest to window corner)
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
  acDisplayMesh.rotation.y = Math.PI / 2;
  acDisplayMesh.position.set(0.351, 0.04, -0.49);
  acGroup.add(acDisplayMesh);

  const updateAcDisplay = (acOn: boolean, tempValue: number | null) => {
    updateAcDisplayTexture(acDisp.ctx, acDisp.canvas, acDisp.texture, acOn, tempValue);
  };
  updateAcDisplay(true, 24.0);

  // Cool Airflow Ribbons / Streaks animated downward when AC is ON
  const acAirflowGroup = new THREE.Group();
  acAirflowGroup.position.set(0.35, -0.2, 0);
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
  const stripGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.014, 0.022));
  for (let i = 0; i < 6; i++) {
    const strip = new THREE.Mesh(stripGeo, acAirMat);
    const zOffset = -0.46 + i * 0.185;
    strip.position.set(0.18, -0.08, zOffset);
    strip.rotation.z = -0.58;
    strip.userData.baseZ = zOffset;
    strip.userData.phase = i * 0.45;
    acAirflowGroup.add(strip);
    acAirStrips.push(strip);
  }
  acGroup.add(acAirflowGroup);

  // Click hit proxy for AC
  const acHitProxy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.45, 0.54, 1.56)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  acHitProxy.position.set(0.18, 0, 0);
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
    lamp1PointBounce,
    lamp1BulbMat,
    lamp1ArmUpperGroup,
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
