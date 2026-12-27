import * as THREE from 'three';
import { CityEntityConfig } from '@/data/cities/city1-brew-city';
import { MaterialLibrary } from './Materials';

export interface BuiltEntity {
  id: string;
  config: CityEntityConfig;
  root: THREE.Group;
  lockedGroup: THREE.Group;
  unlockedGroup: THREE.Group;
  padGroup?: THREE.Group;
  unlocked: boolean;
  popProgress: number;
}

export interface AnimatedRefs {
  conveyorItems: THREE.Mesh[];
  goldenCup?: THREE.Group;
  yachts: THREE.Group[];
  airplane?: THREE.Group;
  portalRing?: THREE.Mesh;
  padlocks: THREE.Group[];
}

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

// 3D Doorway Frame at the entrance of every room
function addDoorway(g: THREE.Group, x: number, z: number, gapW: number, height: number, mats: MaterialLibrary) {
  const half = gapW / 2;
  addBox(g, 0.42, height, 0.45, x - half, height / 2 + 0.16, z, mats.doorFrame);
  addBox(g, 0.42, height, 0.45, x + half, height / 2 + 0.16, z, mats.doorFrame);
  addBox(g, gapW + 0.6, 0.36, 0.52, x, height + 0.28, z, mats.pineTeal);
}

// Reusable Open-Roof Cutaway Room: Distinct Wall Paint + Pine Teal Green Top Patti + Doorway + Gamerkie Banner
function addCutawayShell(
  g: THREE.Group,
  w: number,
  d: number,
  wallH: number,
  floorMat: THREE.Material,
  wallMat: THREE.Material,
  mats: MaterialLibrary
) {
  // Floor Tiles (kept clean and light)
  addBox(g, w, 0.18, d, 0, 0.16, 0, floorMat);

  // High Back Wall + Pine Teal Green Top Patti
  addBox(g, w, wallH, 0.55, 0, wallH / 2 + 0.16, -d / 2 + 0.28, wallMat);
  addBox(g, w + 0.25, 0.42, 0.72, 0, wallH + 0.32, -d / 2 + 0.28, mats.pineTeal);

  // Distinct Cutaway Side Walls + Pine Teal Green Top Strip
  const sideH = Math.min(2.3, wallH * 0.56);
  addBox(g, 0.5, sideH, d, -w / 2 + 0.25, sideH / 2 + 0.16, 0, wallMat);
  addBox(g, 0.62, 0.26, d + 0.12, -w / 2 + 0.25, sideH + 0.26, 0, mats.pineTeal);

  addBox(g, 0.5, sideH, d, w / 2 - 0.25, sideH / 2 + 0.16, 0, wallMat);
  addBox(g, 0.62, 0.26, d + 0.12, w / 2 - 0.25, sideH + 0.26, 0, mats.pineTeal);

  // Front Walls with Wide Center Doorway
  const doorGap = Math.min(6.4, Math.max(3.6, w * 0.26));
  const frontSegW = Math.max(1.2, (w - doorGap) / 2 - 0.25);
  addBox(g, frontSegW, 1.2, 0.34, -w / 2 + frontSegW / 2 + 0.25, 0.76, d / 2 - 0.18, wallMat);
  addBox(g, frontSegW + 0.1, 0.2, 0.42, -w / 2 + frontSegW / 2 + 0.25, 1.44, d / 2 - 0.18, mats.pineTeal);

  addBox(g, frontSegW, 1.2, 0.34, w / 2 - frontSegW / 2 - 0.25, 0.76, d / 2 - 0.18, wallMat);
  addBox(g, frontSegW + 0.1, 0.2, 0.42, w / 2 - frontSegW / 2 - 0.25, 1.44, d / 2 - 0.18, mats.pineTeal);

  addDoorway(g, 0, d / 2 - 0.18, doorGap, Math.min(3.0, sideH + 0.65), mats);

  // Gamerkie Present Wall Banner on Inner Left Wall
  if (d >= 8) {
    const gkBanner = mats.createSignMesh('G TIE • GAMERKIE', Math.min(5.2, d * 0.45), 0.95, '#0F766E', '#FEF08A');
    gkBanner.position.set(-w / 2 + 0.58, Math.min(1.65, sideH * 0.78), 0);
    gkBanner.rotation.y = Math.PI / 2;
    g.add(gkBanner);
  }
}

function addCashCounter(g: THREE.Group, x: number, z: number, len: number, mats: MaterialLibrary, rotateY = 0) {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  c.rotation.y = rotateY;
  addBox(c, len, 1.05, 1.35, 0, 0.7, 0, mats.wood);
  addBox(c, len + 0.14, 0.14, 1.5, 0, 1.28, 0, mats.pineTeal);
  addBox(c, 0.75, 0.45, 0.45, len * 0.25, 1.55, 0, mats.darkRoof);
  addBox(c, 0.55, 0.14, 0.32, -len * 0.22, 1.42, 0, mats.cashGreen);
  // G Tie front badge on counter
  const badge = mats.createSignMesh('G TIE', Math.min(2.2, len * 0.42), 0.52, '#0F766E', '#FEF08A');
  badge.position.set(0, 0.72, 0.7);
  c.add(badge);
  g.add(c);
}

function addCafeTable(g: THREE.Group, x: number, z: number, mats: MaterialLibrary) {
  addBox(g, 2.0, 0.14, 2.0, x, 1.05, z, mats.woodLight);
  addCyl(g, 0.14, 0.32, 0.88, x, 0.55, z, mats.darkRoof, 8);
  // G Tie • Gamerkie tabletop logo
  const tLogo = mats.createTableLogoMesh(1.1, 0.62);
  tLogo.position.set(x, 1.13, z);
  g.add(tLogo);
  [[-1.2, 0], [1.2, 0], [0, -1.2], [0, 1.2]].forEach(([cx, cz]) => {
    addBox(g, 0.5, 0.5, 0.5, x + cx, 0.44, z + cz, mats.pineTeal);
  });
}

function addOfficeDesk(g: THREE.Group, x: number, z: number, mats: MaterialLibrary) {
  addBox(g, 2.5, 0.95, 1.3, x, 0.64, z, mats.woodLight);
  addBox(g, 0.9, 0.6, 0.1, x, 1.45, z - 0.15, mats.darkRoof);
  addBox(g, 0.76, 0.44, 0.12, x, 1.45, z - 0.12, mats.glass);
  addBox(g, 0.55, 0.55, 0.55, x, 0.46, z + 0.95, mats.darkRoof);
  const tLogo = mats.createTableLogoMesh(0.85, 0.45);
  tLogo.position.set(x - 0.65, 1.13, z + 0.25);
  g.add(tLogo);
}

// NO ROOF / NO GREY BOX ON UNPURCHASED LAND — Clean Flat Plot Outline + Floating 3D 🔒 Padlock!
export function buildLockedSilhouette(
  cfg: CityEntityConfig,
  mats: MaterialLibrary,
  animRefs?: AnimatedRefs
): THREE.Group {
  const g = new THREE.Group();
  const [w, , d] = cfg.size;

  // Thin flat ground boundary curb only (completely open sky, ZERO roof)
  const borderMat = mats.get('lockBorder', 0x64748b, { transparent: true, opacity: 0.72 });
  const padFloor = mats.get('lockGround', 0x94a3b8, { transparent: true, opacity: 0.28 });
  addBox(g, w * 0.94, 0.06, d * 0.94, 0, 0.18, 0, padFloor);
  addBox(g, w * 0.96, 0.18, 0.28, 0, 0.24, -d * 0.47, borderMat);
  addBox(g, w * 0.96, 0.18, 0.28, 0, 0.24, d * 0.47, borderMat);
  addBox(g, 0.28, 0.18, d * 0.96, -w * 0.47, 0.24, 0, borderMat);
  addBox(g, 0.28, 0.18, d * 0.96, w * 0.47, 0.24, 0, borderMat);

  // Floating 3D Padlock (🔒) in the center of the plot
  const lockScale = Math.max(0.75, Math.min(2.2, Math.min(w, d) * 0.14));
  const padlock = new THREE.Group();
  padlock.position.set(0, 1.7 * lockScale, 0);

  const lockBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.35 * lockScale, 1.15 * lockScale, 0.48 * lockScale),
    mats.goldBright
  );
  const keyhole = new THREE.Mesh(
    new THREE.BoxGeometry(0.22 * lockScale, 0.44 * lockScale, 0.52 * lockScale),
    mats.darkRoof
  );
  keyhole.position.y = -0.05 * lockScale;

  const shackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.46 * lockScale, 0.12 * lockScale, 8, 16, Math.PI),
    mats.steel
  );
  shackle.position.y = 0.56 * lockScale;

  padlock.add(lockBody, keyhole, shackle);
  g.add(padlock);
  animRefs?.padlocks.push(padlock);

  // Clean Floating Locked Price Label above the Padlock
  if (cfg.cost > 0) {
    const price =
      cfg.cost >= 1_000_000
        ? `$${(cfg.cost / 1_000_000).toFixed(1)}M`
        : cfg.cost >= 1_000
          ? `$${(cfg.cost / 1000).toFixed(1)}K`
          : `$${cfg.cost}`;
    const board = mats.createSignMesh(
      `🔒 ${cfg.label.toUpperCase().slice(0, 18)}`,
      Math.max(3.2, Math.min(w * 0.72, 9.5)),
      1.6,
      '#0F172A',
      '#FEF08A',
      `LOCKED • ${price}`
    );
    board.position.set(0, 3.1 * lockScale + 1.0, 0);
    g.add(board);
  }

  return g;
}

export function buildUnlockedPrefab(
  cfg: CityEntityConfig,
  mats: MaterialLibrary,
  animRefs: AnimatedRefs
): THREE.Group {
  const g = new THREE.Group();
  const [w, h, d] = cfg.size;

  switch (cfg.prefab) {
    // ================= ZONE 1 =================
    case 'tea_cart': {
      addBox(g, 3.2, 1.0, 1.8, 0, 0.9, 0, mats.wood);
      addBox(g, 3.35, 0.14, 1.95, 0, 1.46, 0, mats.pineTeal);
      const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12);
      [[-1.3, 0.92], [1.3, 0.92], [-1.3, -0.92], [1.3, -0.92]].forEach(([wx, wz]) => {
        const wheel = new THREE.Mesh(wheelGeo, mats.darkRoof);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.42, wz);
        g.add(wheel);
      });
      [[-1.4, -0.75], [1.4, -0.75], [-1.4, 0.75], [1.4, 0.75]].forEach(([px, pz]) => {
        addBox(g, 0.12, 1.4, 0.12, px, 2.15, pz, mats.woodLight);
      });
      for (let i = 0; i < 6; i++) {
        addBox(g, 0.62, 0.16, 2.25, -1.55 + i * 0.62, 2.86, 0, i % 2 === 0 ? mats.pineTeal : mats.warmCream);
      }
      addCyl(g, 0.35, 0.38, 0.65, -0.6, 1.85, 0, mats.steel, 12);
      addCyl(g, 0.18, 0.2, 0.15, -0.6, 2.25, 0, mats.darkRoof, 8);
      addBox(g, 0.95, 0.55, 0.75, 0.65, 1.8, 0, mats.amberGold);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE CART', 3.4, 0.9, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 3.45, 0.95);
      g.add(sign);
      break;
    }

    case 'serve_counter': {
      addBox(g, w, 1.0, d, 0, 0.62, 0, mats.wood);
      addBox(g, w + 0.14, 0.14, d + 0.14, 0, 1.18, 0, mats.pineTeal);
      addBox(g, 0.7, 0.45, 0.5, 1.55, 1.45, 0, mats.darkRoof);
      const frontLogo = mats.createSignMesh('G TIE • GAMERKIE', 2.4, 0.58, '#0F766E', '#FEF08A');
      frontLogo.position.set(-0.3, 0.64, d / 2 + 0.04);
      g.add(frontLogo);
      break;
    }

    case 'cash_zone': {
      addBox(g, w, 0.1, d, 0, 0.18, 0, mats.cashGreen);
      const label = mats.createSignMesh('G TIE CASH', 2.0, 0.62, '#16A34A', '#FFFFFF');
      label.position.set(0, 0.25, 0);
      label.rotation.x = -Math.PI / 2;
      g.add(label);
      break;
    }

    case 'trash_bin': {
      addBox(g, 0.95, 1.1, 0.95, 0, 0.68, 0, mats.steel);
      addBox(g, 1.05, 0.16, 1.05, 0, 1.28, 0, mats.pineTeal);
      break;
    }

    case 'standing_table': {
      addCyl(g, 0.12, 0.38, 0.95, 0, 0.62, 0, mats.darkRoof, 8);
      addCyl(g, 0.85, 0.85, 0.12, 0, 1.12, 0, mats.woodLight, 14);
      const tLogo = mats.createTableLogoMesh(0.95, 0.55);
      tLogo.position.set(0, 1.19, 0);
      g.add(tLogo);
      break;
    }

    case 'lease_gate': {
      addDoorway(g, 0, 0, 4.4, 2.8, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'OPEN G TIE CAFE', 4.6, 1.1, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 3.45, 0);
      g.add(sign);
      break;
    }

    // ================= ZONE 2: G TIE CORNER CAFE & POLICE STATION =================
    case 'cafe_shell': {
      addCutawayShell(g, w, d, 4.4, mats.warmCream, mats.wallPaint, mats);
      addCashCounter(g, -5.5, 8, 7.2, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE CORNER CAFE', 11.5, 2.1, '#0F766E', '#FEF08A', 'GAMERKIE PRESENT');
      sign.position.set(0, 3.65, -d / 2 + 0.68);
      g.add(sign);
      break;
    }

    case 'iced_tea_bar': {
      addBox(g, w, 1.05, d, 0, 0.68, 0, mats.coastalBlue);
      addBox(g, w + 0.15, 0.14, d + 0.15, 0, 1.26, 0, mats.pineTeal);
      addCyl(g, 0.42, 0.42, 0.8, -0.55, 1.72, 0, mats.glass, 10);
      addCyl(g, 0.42, 0.42, 0.8, 0.55, 1.72, 0, mats.amberGold, 10);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE ICED TEA', 2.8, 0.75, '#0284C7', '#FFFFFF');
      sign.position.set(0, 2.55, 0);
      g.add(sign);
      break;
    }

    case 'pastry_oven': {
      addBox(g, w, 1.3, d, 0, 0.8, 0, mats.wood);
      addBox(g, w * 0.78, 0.65, 0.2, 0, 0.85, d / 2 + 0.05, mats.amberGold);
      addBox(g, w + 0.12, 0.16, d + 0.12, 0, 1.54, 0, mats.pineTeal);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE BURGER GRILL', 3.0, 0.75, '#D97706', '#FFFFFF');
      sign.position.set(0, 2.55, 0);
      g.add(sign);
      break;
    }

    case 'hr_desk': {
      addBox(g, w, 1.0, d, 0, 0.65, 0, mats.darkRoof);
      addBox(g, w + 0.16, 0.14, d + 0.16, 0, 1.2, 0, mats.pineTeal);
      addBox(g, 0.85, 0.6, 0.12, 0, 1.55, 0, mats.glass);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE HR', 3.2, 0.82, '#0F766E', '#FEF08A');
      sign.position.set(0, 2.45, 0);
      g.add(sign);
      break;
    }

    case 'dining_set': {
      [-3.6, 0, 3.6].forEach((tx) => addCafeTable(g, tx, 0, mats));
      break;
    }

    case 'police_station': {
      addCutawayShell(g, w, d, 4.4, mats.sidewalk, mats.wallCool, mats);
      // Dispatch Desk + Jail Holding Bars + Patrol Siren Beacon
      addOfficeDesk(g, -3.5, -2.0, mats);
      addCashCounter(g, 2.5, -1.8, 4.2, mats);
      // Siren roof light bar on back wall
      addBox(g, 2.6, 0.35, 0.45, 0, 4.85, -d / 2 + 0.3, mats.darkRoof);
      addBox(g, 1.0, 0.4, 0.46, -0.75, 4.9, -d / 2 + 0.3, mats.get('sirenRed', 0xef4444, { emissive: 0xef4444 }));
      addBox(g, 1.0, 0.4, 0.46, 0.75, 4.9, -d / 2 + 0.3, mats.get('sirenBlue', 0x2563eb, { emissive: 0x2563eb }));
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE POLICE', 9.5, 1.9, '#1D4ED8', '#FFFFFF', 'GAMERKIE SECURITY');
      sign.position.set(0, 3.45, -d / 2 + 0.68);
      g.add(sign);
      break;
    }

    // ================= ZONE 3: DRIVE-THRU & OPEN-ROOF G TIE HQ =================
    case 'packaging_unit': {
      addBox(g, w, 1.1, d, 0, 0.7, 0, mats.steel);
      addBox(g, w * 0.7, 0.9, 1.8, 0, 1.65, 0, mats.pineTeal);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE BOX', 3.2, 0.85, '#0F766E', '#FEF08A');
      sign.position.set(0, 2.75, 0);
      g.add(sign);
      break;
    }

    case 'drivethru_window': {
      addBox(g, w, 3.0, d, 0, 1.65, 0, mats.wallPaint);
      addBox(g, w + 0.2, 0.32, d + 0.2, 0, 3.25, 0, mats.pineTeal);
      addCashCounter(g, 0, 0, 2.2, mats, Math.PI / 2);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE DRIVE-THRU', 4.6, 1.1, '#0F766E', '#FEF08A');
      sign.position.set(-w / 2 - 0.1, 3.1, 0);
      sign.rotation.y = -Math.PI / 2;
      g.add(sign);
      break;
    }

    case 'rider_dock': {
      addBox(g, w, 0.22, d, 0, 0.18, 0, mats.sidewalk);
      [-w / 2 + 1, 0, w / 2 - 1].forEach((px) => {
        addBox(g, 0.35, 2.8, 0.35, px, 1.5, -d / 2 + 0.5, mats.pineTeal);
      });
      addBox(g, w + 0.4, 0.25, 1.6, 0, 2.9, -d / 2 + 0.8, mats.pineTeal);
      [-4.5, 0, 4.5].forEach((sx) => {
        addBox(g, 0.9, 0.65, 1.7, sx, 0.55, 0.8, mats.amberGold);
        addBox(g, 0.75, 0.65, 0.75, sx, 0.95, 0.1, mats.pineTeal);
      });
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE DELIVERY', 8.5, 1.5, '#0F766E', '#FFFFFF', 'GAMERKIE');
      sign.position.set(0, 3.5, -d / 2 + 1.65);
      g.add(sign);
      break;
    }

    case 'hq_office': {
      addCutawayShell(g, w, d, 4.6, mats.sidewalk, mats.wallCool, mats);
      addOfficeDesk(g, -4.0, -3.2, mats);
      addOfficeDesk(g, -0.5, -3.2, mats);
      addOfficeDesk(g, -4.0, 1.4, mats);
      addOfficeDesk(g, -0.5, 1.4, mats);
      addCashCounter(g, 4.2, -0.8, 4.2, mats, Math.PI / 2);
      const hrSign = mats.createSignMesh('G TIE HR & ACCOUNTS', 3.6, 0.85, '#0F766E', '#FEF08A');
      hrSign.position.set(4.2, 2.5, -3.4);
      g.add(hrSign);
      addBox(g, 1.6, 2.6, 0.9, 5.2, 1.45, -d / 2 + 1.1, mats.darkRoof);
      addBox(g, 1.2, 0.2, 0.95, 5.2, 2.2, -d / 2 + 1.1, mats.cashGreen);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE HQ', 10.5, 2.0, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 3.65, -d / 2 + 0.68);
      g.add(sign);
      break;
    }

    // ================= ZONE 4: OPEN-ROOF G TIE FACTORY & MERGER SHOPS =================
    case 'factory_shell': {
      addCutawayShell(g, w, d, 5.2, mats.sidewalk, mats.wallCool, mats);
      [-10, -3, 4].forEach((cx) => {
        addCyl(g, 1.1, 1.2, 5.8, cx, 3.1, -d / 2 + 1.6, mats.steel, 12);
        addCyl(g, 1.25, 1.25, 0.45, cx, 5.9, -d / 2 + 1.6, mats.pineTeal, 12);
      });
      addCashCounter(g, -11, 5.5, 4.5, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE FACTORY', 14.5, 2.3, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(2, 4.3, -d / 2 + 0.72);
      g.add(sign);
      break;
    }

    case 'bottling_line': {
      addBox(g, w, 0.8, 2.2, 0, 0.8, 0, mats.darkRoof);
      addBox(g, w - 0.6, 0.14, 1.8, 0, 1.25, 0, mats.steel);
      [-8, 0, 8].forEach((ax) => {
        addBox(g, 1.4, 2.6, 2.6, ax, 1.9, 0, mats.pineTeal);
      });
      for (let i = 0; i < 8; i++) {
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.85, 1.1),
          i % 2 === 0 ? mats.amberGold : mats.pineTealLight
        );
        crate.position.set(-12 + i * 3.4, 1.72, 0);
        g.add(crate);
        animRefs.conveyorItems.push(crate);
      }
      break;
    }

    case 'truck_bay': {
      addBox(g, w, 0.2, d, 0, 0.15, 0, mats.sidewalk);
      const truck = new THREE.Group();
      addBox(truck, 2.5, 2.4, 5.2, 0, 1.6, -1.0, mats.white);
      addBox(truck, 2.56, 0.48, 5.25, 0, 2.3, -1.0, mats.pineTeal);
      addBox(truck, 2.3, 1.9, 2.2, 0, 1.35, 2.7, mats.amberGold);
      addBox(truck, 2.1, 0.8, 0.2, 0, 1.75, 3.82, mats.glass);
      const tSign = mats.createSignMesh('G TIE • GAMERKIE', 3.8, 0.75, '#0F766E', '#FEF08A');
      tSign.position.set(-1.32, 1.6, -1.0);
      tSign.rotation.y = -Math.PI / 2;
      truck.add(tSign);
      [-2.5, 2.5].forEach((wz) => {
        const w1 = addCyl(truck, 0.55, 0.55, 0.35, -1.25, 0.55, wz, mats.darkRoof, 10);
        const w2 = addCyl(truck, 0.55, 0.55, 0.35, 1.25, 0.55, wz, mats.darkRoof, 10);
        w1.rotation.z = Math.PI / 2;
        w2.rotation.z = Math.PI / 2;
      });
      g.add(truck);
      break;
    }

    case 'merger_shop': {
      addCutawayShell(g, w, d, 4.0, mats.warmCream, mats.wallPaint, mats);
      addCashCounter(g, -1.8, -1.6, 4.5, mats);
      addBox(g, 2.0, 1.9, 1.8, 3.0, 1.1, -2.2, mats.amberGold);
      addCafeTable(g, -2.2, 1.6, mats);
      addCafeTable(g, 2.2, 1.6, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE SHOP', 7.5, 1.5, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 3.25, -d / 2 + 0.65);
      g.add(sign);
      break;
    }

    // ================= ZONE 5: ARMY BARRACKS & DOWNTOWN =================
    case 'army_barracks': {
      addCutawayShell(g, w, d, 4.8, mats.sidewalk, mats.get('armyWall', 0x4b5563), mats);
      // Armory Weapon Racks + Command Strategy Table + Watchtower Pillar
      [-4.8, 0, 4.8].forEach((rx) => {
        addBox(g, 2.4, 1.8, 0.9, rx, 1.1, -d / 2 + 1.6, mats.darkRoof);
        addBox(g, 2.0, 0.22, 0.95, rx, 1.6, -d / 2 + 1.6, mats.goldBright);
      });
      addCafeTable(g, 0, 1.4, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE ARMY BARRACKS', 11.5, 2.0, '#14532D', '#FEF08A', 'GAMERKIE FORCES');
      sign.position.set(0, 3.85, -d / 2 + 0.7);
      g.add(sign);
      break;
    }

    case 'metro_kiosk': {
      addCutawayShell(g, w, d, 4.8, mats.sidewalk, mats.wallCool, mats);
      addCashCounter(g, -3.5, 0, 5.5, mats, Math.PI / 2);
      addCafeTable(g, 3.5, -3.5, mats);
      addCafeTable(g, 3.5, 3.5, mats);
      addBox(g, 0.5, 4.5, 0.5, w / 2 - 0.6, 2.4, 5.5, mats.pineTeal);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE BUS STAND', 10, 2.0, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 3.8, -d / 2 + 0.7);
      g.add(sign);
      break;
    }

    case 'cinema_lounge': {
      addCutawayShell(g, w, d, 5.5, mats.darkRoof, mats.wallPaint, mats);
      addBox(g, 11, 4.2, 0.35, 4.5, 2.6, -d / 2 + 0.9, mats.glass);
      for (let rx = 0; rx < 4; rx++) {
        addBox(g, 1.8, 0.9, 1.2, 0.5 + rx * 2.5, 0.6, -1.5, mats.saleCoral);
        addBox(g, 1.8, 0.9, 1.2, 0.5 + rx * 2.5, 0.6, 2.5, mats.saleCoral);
      }
      addCashCounter(g, -6.5, -1, 6.2, mats, Math.PI / 2);
      addCafeTable(g, -6.5, 5.5, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE CINEMA', 11, 2.2, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 4.4, -d / 2 + 0.7);
      g.add(sign);
      break;
    }

    case 'central_park': {
      addBox(g, w, 0.22, d, 0, 0.18, 0, mats.parkGrass);
      addBox(g, w, 0.25, 3.5, 0, 0.2, 0, mats.sidewalk);
      addBox(g, 3.5, 0.25, d, 0, 0.2, 0, mats.sidewalk);
      addCyl(g, 4.2, 4.2, 0.26, -8, 0.2, -5, mats.coastalBlue, 14);
      addCashCounter(g, 0, -2.5, 5.0, mats);
      addCafeTable(g, 8, -5, mats);
      addCafeTable(g, 8, 5, mats);
      addCafeTable(g, -8, 6, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE PARK', 8, 1.6, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(w / 2 - 0.5, 3.0, 0);
      sign.rotation.y = Math.PI / 2;
      g.add(sign);
      break;
    }

    case 'tech_tower': {
      addCutawayShell(g, w, d, 5.2, mats.sidewalk, mats.wallCool, mats);
      addCashCounter(g, -4, 3, 6.5, mats);
      addCafeTable(g, 5, 3, mats);
      addOfficeDesk(g, 5, -3.5, mats);
      addOfficeDesk(g, -5, -3.5, mats);
      addBox(g, w * 0.55, h * 0.78, 6.5, 0, h * 0.39 + 4.5, -d / 2 + 3.8, mats.glass);
      addBox(g, w * 0.58, 0.8, 6.8, 0, h * 0.78 + 4.5, -d / 2 + 3.8, mats.pineTeal);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE TECH TOWER', 11, 2.2, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 12.5, -d / 2 + 7.2);
      g.add(sign);
      break;
    }

    case 'shopping_mall': {
      addCutawayShell(g, w, d, 5.5, mats.warmCream, mats.wallPaint, mats);
      addCashCounter(g, -8, -4.5, 7.5, mats);
      addCashCounter(g, 6, -4.5, 7.5, mats);
      [-10, -2, 6, 12].forEach((tx) => addCafeTable(g, tx, 3.2, mats));
      addOfficeDesk(g, 13.5, -4.5, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE MALL', 13, 2.4, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 4.5, -d / 2 + 0.72);
      g.add(sign);
      break;
    }

    case 'vault_plaza': {
      addCutawayShell(g, w, d, 5.2, mats.sidewalk, mats.wallCool, mats);
      addCashCounter(g, -4.5, 0, 7.5, mats, Math.PI / 2);
      for (let i = 0; i < 4; i++) {
        addBox(g, 2.8, 1.4, 2.2, 4.5, 0.9 + (i % 2) * 1.4, -4 + Math.floor(i / 2) * 6, mats.cashGreen);
      }
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE VAULT', 10, 2.1, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 4.2, -d / 2 + 0.7);
      g.add(sign);
      break;
    }

    // ================= ZONE 6: WATERFRONT, CITY HALL & FINAL CITY WALL =================
    case 'yacht_club': {
      addCutawayShell(g, w, d * 0.55, 4.5, mats.warmCream, mats.wallPaint, mats);
      addCashCounter(g, -6, 0, 6.5, mats);
      addCafeTable(g, 4, 2, mats);
      addCafeTable(g, 9.5, 2, mats);
      addBox(g, 3.2, 0.25, 16, -6, 0.35, -14, mats.woodLight);
      addBox(g, 3.2, 0.25, 16, 6, 0.35, -14, mats.woodLight);
      [-6, 6].forEach((yx) => {
        const yacht = new THREE.Group();
        addBox(yacht, 2.8, 0.9, 7.5, 0, 0.45, 0, mats.white);
        addBox(yacht, 2.2, 1.0, 3.8, 0, 1.3, 0.5, mats.glass);
        addBox(yacht, 2.85, 0.22, 7.6, 0, 0.9, 0, mats.pineTeal);
        yacht.position.set(yx, 0.15, -17);
        g.add(yacht);
        animRefs.yachts.push(yacht);
      });
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE YACHT CLUB', 10, 2.0, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 3.7, -d * 0.27 + 0.65);
      g.add(sign);
      break;
    }

    case 'city_stadium': {
      addBox(g, w, 0.3, d, 0, 0.2, 0, mats.parkGrass);
      addBox(g, w, 5.0, 2.4, 0, 2.6, -d / 2 + 1.2, mats.wallCool);
      addBox(g, w + 0.2, 0.45, 2.6, 0, 5.25, -d / 2 + 1.2, mats.pineTeal);
      addBox(g, 2.4, 3.6, d, -w / 2 + 1.2, 1.9, 0, mats.wallCool);
      addBox(g, 2.4, 3.6, d, w / 2 - 1.2, 1.9, 0, mats.wallCool);
      addCashCounter(g, 0, 6.5, 6, mats);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE ARENA', 11, 2.2, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(0, 4.2, -d / 2 + 2.6);
      g.add(sign);
      break;
    }

    case 'brew_tower_hq': {
      addCutawayShell(g, w, d, 5.5, mats.warmCream, mats.wallPaint, mats);
      addCashCounter(g, 0, 5.5, 9.0, mats);
      addOfficeDesk(g, -7, 0, mats);
      addOfficeDesk(g, 7, 0, mats);
      addCafeTable(g, -7, 7, mats);
      addCafeTable(g, 7, 7, mats);
      addBox(g, 13, h * 0.72, 9.5, 0, h * 0.36 + 5.0, -d / 2 + 5.5, mats.glass);
      addBox(g, 13.6, 1.1, 10.1, 0, h * 0.72 + 5.0, -d / 2 + 5.5, mats.pineTeal);
      addCyl(g, 0.25, 1.1, 7.5, 0, h * 0.72 + 9.2, -d / 2 + 5.5, mats.goldBright, 10);
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE CITY HALL', 13, 2.6, '#0F766E', '#FEF08A', 'GAMERKIE EMPIRE');
      sign.position.set(0, 14.5, -d / 2 + 10.6);
      g.add(sign);
      break;
    }

    case 'city_wall_gate': {
      // Heavy Twin Watchtowers flanking Brew Street at x=96, z=15!
      [-7.8, 7.8].forEach((tz) => {
        addBox(g, 5.0, 9.5, 5.0, 0, 4.85, tz, mats.wallCool);
        addBox(g, 5.4, 0.8, 5.4, 0, 9.9, tz, mats.pineTeal);
        addBox(g, 4.2, 1.4, 4.2, 0, 10.9, tz, mats.darkRoof);
      });
      // Overhead Fortress Bridge Archway spanning Brew Street
      addBox(g, 4.6, 2.2, 16.5, 0, 8.2, 0, mats.wallCool);
      addBox(g, 4.9, 0.55, 16.9, 0, 9.5, 0, mats.pineTeal);
      const signW = mats.createSignMesh('G TIE CITY WALL', 11.5, 2.1, '#0F766E', '#FEF08A', 'GAMERKIE FORTRESS');
      signW.position.set(-2.5, 8.2, 0);
      signW.rotation.y = -Math.PI / 2;
      g.add(signW);
      break;
    }

    case 'golden_cup': {
      addBox(g, 5.5, 1.4, 5.5, 0, 0.7, 0, mats.sidewalk);
      addBox(g, 4.2, 1.0, 4.2, 0, 1.85, 0, mats.pineTeal);
      const cup = new THREE.Group();
      addCyl(cup, 1.7, 1.2, 3.0, 0, 0, 0, mats.goldBright, 16);
      addCyl(cup, 1.9, 1.8, 0.45, 0, 1.6, 0, mats.amberGold, 16);
      cup.position.set(0, 4.4, 0);
      g.add(cup);
      animRefs.goldenCup = cup;
      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE • GAMERKIE', 9.0, 1.8, '#0F766E', '#FEF08A');
      sign.position.set(0, 2.0, 2.9);
      g.add(sign);
      break;
    }

    case 'airport': {
      const term = new THREE.Group();
      term.position.set(-8, 0, 5);
      addCutawayShell(term, 24, 12, 4.8, mats.sidewalk, mats.wallCool, mats);
      addCashCounter(term, -4, -2.5, 7.5, mats);
      addCafeTable(term, 5, 1.5, mats);
      addCafeTable(term, -5, 2.5, mats);
      g.add(term);

      addBox(g, w, 0.16, 8, 0, 0.16, -10, mats.asphalt);
      for (let rx = -16; rx <= 16; rx += 6) {
        addBox(g, 3.2, 0.04, 0.4, rx, 0.25, -10, mats.white);
      }

      const plane = new THREE.Group();
      addCyl(plane, 0.75, 0.75, 7.5, 0, 1.4, 0, mats.white, 10).rotation.z = Math.PI / 2;
      addBox(plane, 2.0, 0.16, 8.2, 0, 1.35, 0, mats.pineTeal);
      addBox(plane, 1.4, 1.8, 0.2, -3.2, 2.2, 0, mats.amberGold);
      plane.position.set(-14, 0.2, -10);
      g.add(plane);
      animRefs.airplane = plane;

      const sign = mats.createSignMesh(cfg.signText ?? 'G TIE AIRPORT', 12, 2.2, '#0F766E', '#FEF08A', 'GAMERKIE');
      sign.position.set(-8, 4.3, -1.4);
      g.add(sign);
      break;
    }

    case 'world_portal': {
      addBox(g, 8, 0.4, 4, 0, 0.3, 0, mats.darkRoof);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.8, 0.38, 10, 24),
        mats.get('portalGlow', 0x14b8a6, { emissive: 0x0f766e })
      );
      ring.position.set(0, 3.4, 0);
      g.add(ring);
      animRefs.portalRing = ring;

      const sign = mats.createSignMesh(
        cfg.signText ?? 'G TIE CITY 2',
        7.5,
        1.6,
        '#0F172A',
        '#FEF08A',
        'GAMERKIE PRESTIGE'
      );
      sign.position.set(0, 7.2, 0);
      g.add(sign);
      break;
    }

    default: {
      addBox(g, w, h, d, 0, h / 2, 0, mats.pineTeal);
      break;
    }
  }

  return g;
}
