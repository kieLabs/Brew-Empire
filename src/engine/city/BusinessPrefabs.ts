import * as THREE from 'three';
import { NewBusinessPrefabType } from '@/data/businesses/four-new-businesses';
import { MaterialLibrary } from './Materials';

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material
) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  seg = 10
) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addFloorRing(parent: THREE.Object3D, x: number, z: number, color: number, mats: MaterialLibrary) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.25, 20),
    mats.get(`bizRing_${color}`, color, { transparent: true, opacity: 0.88 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.27, z);
  parent.add(ring);
}

function addDoorway(g: THREE.Group, x: number, z: number, gapW: number, height: number, mats: MaterialLibrary) {
  const half = gapW / 2;
  addBox(g, 0.44, height, 0.45, x - half, height / 2 + 0.16, z, mats.doorFrame);
  addBox(g, 0.44, height, 0.45, x + half, height / 2 + 0.16, z, mats.doorFrame);
  addBox(g, gapW + 0.65, 0.36, 0.54, x, height + 0.28, z, mats.pineTeal);
}

// Open-Roof Cutaway Shell: Light Floor Tiles + Distinct Wall Color + Pine Teal Top Strip + Doorway + Gamerkie Banner
function addOpenShell(
  g: THREE.Group,
  w: number,
  d: number,
  wallH: number,
  floorMat: THREE.Material,
  wallMat: THREE.Material,
  mats: MaterialLibrary
) {
  // Light floor tiles
  addBox(g, w, 0.18, d, 0, 0.16, 0, floorMat);

  // High Back Wall + Pine Teal Green Top Patti
  addBox(g, w, wallH, 0.55, 0, wallH / 2 + 0.16, -d / 2 + 0.28, wallMat);
  addBox(g, w + 0.25, 0.46, 0.75, 0, wallH + 0.36, -d / 2 + 0.28, mats.pineTeal);

  // Distinct Side Walls + Pine Teal Green Top Strip
  const sideH = Math.min(2.25, wallH * 0.52);
  addBox(g, 0.5, sideH, d, -w / 2 + 0.25, sideH / 2 + 0.16, 0, wallMat);
  addBox(g, 0.62, 0.26, d + 0.12, -w / 2 + 0.25, sideH + 0.26, 0, mats.pineTeal);

  addBox(g, 0.5, sideH, d, w / 2 - 0.25, sideH / 2 + 0.16, 0, wallMat);
  addBox(g, 0.62, 0.26, d + 0.12, w / 2 - 0.25, sideH + 0.26, 0, mats.pineTeal);

  // Front Walls with Wide Framed Entrance Doorway
  const doorGap = 6.8;
  const segW = Math.max(2.0, (w - doorGap) / 2 - 0.25);
  addBox(g, segW, 1.25, 0.34, -w / 2 + segW / 2 + 0.25, 0.78, d / 2 - 0.18, wallMat);
  addBox(g, segW + 0.1, 0.22, 0.42, -w / 2 + segW / 2 + 0.25, 1.48, d / 2 - 0.18, mats.pineTeal);

  addBox(g, segW, 1.25, 0.34, w / 2 - segW / 2 - 0.25, 0.78, d / 2 - 0.18, wallMat);
  addBox(g, segW + 0.1, 0.22, 0.42, w / 2 - segW / 2 - 0.25, 1.48, d / 2 - 0.18, mats.pineTeal);

  addDoorway(g, 0, d / 2 - 0.18, doorGap, 3.0, mats);

  // G Tie • Gamerkie Side Wall Banner
  const banner = mats.createSignMesh('G TIE • GAMERKIE', 5.8, 1.0, '#0F766E', '#FEF08A');
  banner.position.set(-w / 2 + 0.58, 1.55, 1.5);
  banner.rotation.y = Math.PI / 2;
  g.add(banner);
}

function addDisplayCounter(
  g: THREE.Group,
  x: number,
  z: number,
  len: number,
  bodyMat: THREE.Material,
  mats: MaterialLibrary
) {
  addBox(g, len, 1.08, 1.45, x, 0.7, z, bodyMat);
  addBox(g, len + 0.16, 0.16, 1.6, x, 1.3, z, mats.pineTeal);
  addBox(g, 0.72, 0.42, 0.42, x + len * 0.42, 1.56, z, mats.darkRoof);
  const cLogo = mats.createSignMesh('G TIE • GAMERKIE', Math.min(3.4, len * 0.45), 0.56, '#0F766E', '#FEF08A');
  cLogo.position.set(x - 0.4, 0.72, z + 0.75);
  g.add(cLogo);
  addFloorRing(g, x, z - 1.8, 0x0f766e, mats);
}

function addCashPadVisual(g: THREE.Group, x: number, z: number, mats: MaterialLibrary) {
  addBox(g, 2.5, 0.1, 2.5, x, 0.24, z, mats.cashGreen);
  addFloorRing(g, x, z, 0x22c55e, mats);
}

function addBedUnit(
  g: THREE.Group,
  x: number,
  z: number,
  blanketColor: number,
  mats: MaterialLibrary,
  isHospital = false
) {
  const frameMat = isHospital ? mats.steel : mats.wood;
  const blanketMat = mats.get(`blanket_${blanketColor}`, blanketColor);
  addBox(g, 4.4, 1.35, 0.18, x, 0.85, z - 2.35, isHospital ? mats.glass : mats.wallPaint);
  addBox(g, 4.45, 0.18, 0.24, x, 1.6, z - 2.35, mats.pineTeal);
  addBox(g, 3.2, 0.45, 1.85, x, 0.42, z, frameMat);
  addBox(g, 3.0, 0.28, 1.7, x, 0.74, z, mats.white);
  addBox(g, 2.0, 0.16, 1.72, x - 0.45, 0.88, z, blanketMat);
  addBox(g, 0.62, 0.2, 1.3, x + 1.05, 0.94, z, mats.warmCream);
  addBox(g, 0.75, 0.75, 0.75, x + 1.3, 0.56, z - 1.45, isHospital ? mats.white : mats.woodLight);
  if (isHospital) {
    addBox(g, 0.55, 0.45, 0.14, x + 1.3, 1.22, z - 1.45, mats.darkRoof);
    addBox(g, 0.45, 0.3, 0.16, x + 1.3, 1.22, z - 1.42, mats.cashGreen);
  } else {
    addCyl(g, 0.22, 0.28, 0.4, x + 1.3, 1.15, z - 1.45, mats.goldBright, 8);
  }
}

export function buildNewBusinessPrefab(
  prefab: NewBusinessPrefabType,
  size: [number, number, number],
  signText: string | undefined,
  mats: MaterialLibrary
): THREE.Group {
  const g = new THREE.Group();
  const [w, , d] = size;

  switch (prefab) {
    // ================= 1. G TIE TIMBER & FURNITURE MART =================
    case 'timber_furniture': {
      addOpenShell(g, w, d, 4.6, mats.warmCream, mats.wallPaint, mats);

      addBox(g, 3.4, 0.35, 2.4, -8.0, 0.35, -7.2, mats.darkRoof);
      for (let row = 0; row < 2; row++) {
        for (let c = -1; c <= 1; c++) {
          const log = addCyl(g, 0.34, 0.34, 2.4, -8.0 + c * 0.74, 0.76 + row * 0.62, -7.2, mats.wood, 8);
          log.rotation.x = Math.PI / 2;
        }
      }
      const s1 = mats.createSignMesh('TIMBER LOGS', 3.2, 0.75, '#78350F', '#FEF3C7');
      s1.position.set(-8.0, 2.65, -8.5);
      g.add(s1);
      addFloorRing(g, -8.0, -4.8, 0xf59e0b, mats);

      addBox(g, 3.4, 1.0, 2.2, -2.5, 0.7, -7.2, mats.woodLight);
      addCyl(g, 0.55, 0.55, 0.08, -2.5, 1.35, -7.2, mats.steel, 12);
      const s2 = mats.createSignMesh('OAK CHAIRS', 3.2, 0.75, '#B45309', '#FFFFFF');
      s2.position.set(-2.5, 2.65, -8.5);
      g.add(s2);
      addFloorRing(g, -2.5, -4.8, 0xf59e0b, mats);

      addBox(g, 3.4, 1.0, 2.2, 3.0, 0.7, -7.2, mats.wood);
      addBox(g, 1.6, 0.16, 1.1, 3.0, 1.38, -7.2, mats.amberGold);
      const s3 = mats.createSignMesh('WOOD TABLES', 3.2, 0.75, '#92400E', '#FEF08A');
      s3.position.set(3.0, 2.65, -8.5);
      g.add(s3);
      addFloorRing(g, 3.0, -4.8, 0xf59e0b, mats);

      // Display table with G Tie tabletop logo
      addBox(g, 2.6, 0.18, 1.8, 7.6, 1.05, -2.0, mats.woodLight);
      addBox(g, 2.2, 0.75, 1.4, 7.6, 0.55, -2.0, mats.wood);
      const dLogo = mats.createTableLogoMesh(1.3, 0.72);
      dLogo.position.set(7.6, 1.16, -2.0);
      g.add(dLogo);
      addBox(g, 2.6, 0.9, 1.5, 7.6, 0.62, 4.8, mats.pineTeal);

      addDisplayCounter(g, -2.0, 2.2, 8.4, mats.wood, mats);
      addCashPadVisual(g, 5.2, 2.2, mats);

      const mainSign = mats.createSignMesh(signText ?? 'G TIE TIMBER', 12.0, 2.0, '#0F766E', '#FEF08A', 'GAMERKIE');
      mainSign.position.set(0, 3.9, -d / 2 + 0.72);
      g.add(mainSign);
      break;
    }

    // ================= 2. G TIE RESTAURANT & LODGE =================
    case 'restaurant_lodge': {
      addOpenShell(g, w, d, 4.8, mats.warmCream, mats.wallPaint, mats);

      addBox(g, 3.2, 1.1, 2.2, -8.5, 0.72, -7.2, mats.darkRoof);
      addBox(g, 2.6, 0.2, 1.6, -8.5, 1.32, -7.2, mats.saleCoral);
      const k1 = mats.createSignMesh('HOT KITCHEN', 3.0, 0.72, '#DC2626', '#FFFFFF');
      k1.position.set(-8.5, 2.6, -8.5);
      g.add(k1);
      addFloorRing(g, -8.5, -4.8, 0xf59e0b, mats);

      addBox(g, 3.0, 1.1, 2.2, -3.8, 0.72, -7.2, mats.coastalBlue);
      addBox(g, 2.4, 0.4, 1.4, -3.8, 1.45, -7.2, mats.glass);
      const k2 = mats.createSignMesh('DRINKS BAR', 2.9, 0.72, '#0284C7', '#FFFFFF');
      k2.position.set(-3.8, 2.6, -8.5);
      g.add(k2);
      addFloorRing(g, -3.8, -4.8, 0x38bdf8, mats);

      addBox(g, 3.0, 1.1, 2.2, 1.0, 0.72, -7.2, mats.amberGold);
      addBox(g, 2.2, 0.35, 1.2, 1.0, 1.42, -7.2, mats.white);
      const k3 = mats.createSignMesh('LODGE ROOMS', 3.0, 0.72, '#B45309', '#FEF08A');
      k3.position.set(1.0, 2.6, -8.5);
      g.add(k3);
      addFloorRing(g, 1.0, -4.8, 0xfbbf24, mats);

      // Restaurant Dining Table with G Tie Logo
      addBox(g, 2.2, 0.14, 2.2, -8.5, 1.05, 6.2, mats.woodLight);
      addCyl(g, 0.15, 0.32, 0.88, -8.5, 0.55, 6.2, mats.darkRoof, 8);
      const rLogo = mats.createTableLogoMesh(1.15, 0.65);
      rLogo.position.set(-8.5, 1.13, 6.2);
      g.add(rLogo);
      [[-1.3, 0], [1.3, 0], [0, -1.3], [0, 1.3]].forEach(([cx, cz]) => {
        addBox(g, 0.5, 0.5, 0.5, -8.5 + cx, 0.44, 6.2 + cz, mats.pineTeal);
      });

      // Lodge Wing Divider with Pine Teal Top Patti + Doorway
      addBox(g, 0.25, 1.7, 13.0, 5.2, 1.0, -3.6, mats.wallPaint);
      addBox(g, 0.32, 0.2, 13.1, 5.2, 1.9, -3.6, mats.pineTeal);
      addBedUnit(g, 8.2, -6.5, 0x7c3aed, mats, false);
      addBedUnit(g, 8.2, -1.0, 0x0d9488, mats, false);
      addBedUnit(g, 8.2, 4.5, 0xd97706, mats, false);

      addDisplayCounter(g, -4.0, 2.2, 8.4, mats.wood, mats);
      addCashPadVisual(g, 2.6, 2.2, mats);

      const mainSign = mats.createSignMesh(signText ?? 'G TIE RESTAURANT & LODGE', 12.2, 2.0, '#0F766E', '#FEF08A', 'GAMERKIE');
      mainSign.position.set(0, 4.0, -d / 2 + 0.72);
      g.add(mainSign);
      break;
    }

    // ================= 3. G TIE CITY HOSPITAL =================
    case 'city_hospital': {
      const hospFloor = mats.get('hospFloor', 0xf1f5f9);
      addOpenShell(g, w, d, 5.0, hospFloor, mats.wallCool, mats);

      addBox(g, 2.4, 0.75, 0.22, -9.8, 3.7, -d / 2 + 0.68, mats.saleCoral);
      addBox(g, 0.75, 2.4, 0.22, -9.8, 3.7, -d / 2 + 0.68, mats.saleCoral);

      addBox(g, 3.2, 1.15, 2.2, -10.0, 0.74, -7.2, mats.white);
      addBox(g, 2.6, 0.35, 1.4, -10.0, 1.45, -7.2, mats.saleCoral);
      const m1 = mats.createSignMesh('PHARMACY', 3.0, 0.72, '#DC2626', '#FFFFFF');
      m1.position.set(-10.0, 2.65, -8.5);
      g.add(m1);
      addFloorRing(g, -10.0, -4.8, 0xef4444, mats);

      addBox(g, 3.2, 1.15, 2.2, -5.0, 0.74, -7.2, mats.coastalBlue);
      addBox(g, 2.4, 0.45, 1.3, -5.0, 1.5, -7.2, mats.glass);
      const m2 = mats.createSignMesh('SYRUP LAB', 3.0, 0.72, '#0284C7', '#FFFFFF');
      m2.position.set(-5.0, 2.65, -8.5);
      g.add(m2);
      addFloorRing(g, -5.0, -4.8, 0x38bdf8, mats);

      addBox(g, 3.2, 1.15, 2.2, 0.0, 0.74, -7.2, mats.pineTeal);
      addBox(g, 2.4, 0.4, 1.3, 0.0, 1.48, -7.2, mats.white);
      const m3 = mats.createSignMesh('CARE KITS', 3.0, 0.72, '#0F766E', '#FFFFFF');
      m3.position.set(0.0, 2.65, -8.5);
      g.add(m3);
      addFloorRing(g, 0.0, -4.8, 0x14b8a6, mats);

      addBox(g, 0.25, 1.7, 13.0, 6.2, 1.0, -3.6, mats.wallCool);
      addBox(g, 0.32, 0.2, 13.1, 6.2, 1.9, -3.6, mats.pineTeal);
      addBedUnit(g, 9.5, -6.5, 0x38bdf8, mats, true);
      addBedUnit(g, 9.5, -1.0, 0x38bdf8, mats, true);
      addBedUnit(g, 9.5, 4.5, 0x38bdf8, mats, true);

      addDisplayCounter(g, -5.0, 2.2, 8.4, mats.white, mats);
      addCashPadVisual(g, 2.0, 2.2, mats);

      const mainSign = mats.createSignMesh(signText ?? 'G TIE HOSPITAL', 11.8, 2.0, '#0284C7', '#FFFFFF', 'GAMERKIE CARE');
      mainSign.position.set(1.5, 4.1, -d / 2 + 0.72);
      g.add(mainSign);
      break;
    }

    // ================= 4. G TIE MULTI-SHOP MEGA MALL =================
    case 'mega_mall': {
      addOpenShell(g, w, d, 5.4, mats.sidewalk, mats.wallPaint, mats);

      const shops: Array<{ x: number; label: string; bg: string; matColor: number; ring: number }> = [
        { x: -11.5, label: 'GROCERY MART', bg: '#16A34A', matColor: 0x22c55e, ring: 0x22c55e },
        { x: -4.2, label: 'FASHION SHOP', bg: '#DB2777', matColor: 0xec4899, ring: 0xec4899 },
        { x: 3.2, label: 'ELECTRONICS', bg: '#2563EB', matColor: 0x3b82f6, ring: 0x38bdf8 },
        { x: 10.5, label: 'TOYS & GIFTS', bg: '#D97706', matColor: 0xf59e0b, ring: 0xfbbf24 },
      ];

      shops.forEach((sp, i) => {
        const shopMat = mats.get(`mallShop_${i}`, sp.matColor);
        addBox(g, 5.2, 1.1, 2.4, sp.x, 0.72, -7.2, shopMat);
        addBox(g, 4.8, 0.24, 2.0, sp.x, 1.38, -7.2, mats.white);
        addBox(g, 0.9, 0.6, 0.7, sp.x - 1.4, 1.75, -7.4, mats.amberGold);
        addBox(g, 0.9, 0.6, 0.7, sp.x + 1.4, 1.75, -7.4, mats.glass);
        const sign = mats.createSignMesh(sp.label, 4.4, 0.85, sp.bg, '#FFFFFF');
        sign.position.set(sp.x, 2.75, -8.5);
        g.add(sign);
        addFloorRing(g, sp.x, -4.8, sp.ring, mats);
      });

      [-11.5, 11.5].forEach((bx) => {
        addBox(g, 3.6, 0.52, 1.3, bx, 0.44, 5.5, mats.woodLight);
        addBox(g, 3.6, 0.55, 0.25, bx, 0.85, 4.95, mats.pineTeal);
        const bLogo = mats.createTableLogoMesh(1.2, 0.6);
        bLogo.position.set(bx, 0.72, 5.65);
        g.add(bLogo);
      });

      addDisplayCounter(g, -1.5, 2.2, 11.2, mats.darkRoof, mats);
      addCashPadVisual(g, 7.5, 2.2, mats);

      const mainSign = mats.createSignMesh(signText ?? 'G TIE MEGA MALL', 13.5, 2.2, '#0F766E', '#FEF08A', 'GAMERKIE');
      mainSign.position.set(0, 4.35, -d / 2 + 0.72);
      g.add(mainSign);
      break;
    }
  }

  return g;
}
