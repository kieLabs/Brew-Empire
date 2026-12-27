import * as THREE from 'three';
import { MaterialLibrary } from './Materials';

export type WeaponTier = 0 | 1 | 2 | 3 | 4 | 5;

export type CharacterArchetype =
  | 'hero'
  | 'worker'
  | 'manager'
  | 'cleaner'
  | 'customer'
  | 'police'
  | 'guard'
  | 'soldier'
  | 'thief'
  | 'rival_guard'
  | 'rival_boss';

export interface HumanoidRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponMount: THREE.Group;
  shieldMount: THREE.Group;
  phoneMesh: THREE.Mesh;
}

const SKIN_TONES = [0xfdba74, 0xf3b384, 0xd69668, 0xc68652, 0xf6c9a0];

export function buildDetailedHumanoid(
  mats: MaterialLibrary,
  options: {
    archetype: CharacterArchetype;
    shirtColor?: number;
    isVip?: boolean;
    scale?: number;
    weaponTier?: WeaponTier;
    skinIndex?: number;
  }
): HumanoidRig {
  const { archetype, shirtColor = 0x2563eb, isVip = false, scale = 1, weaponTier = 0 } = options;
  const skinHex = SKIN_TONES[(options.skinIndex ?? Math.floor(Math.random() * SKIN_TONES.length)) % SKIN_TONES.length];
  const skinMat = mats.get(`skin_${skinHex}`, skinHex);
  const shoeMat = mats.get('shoeDark', 0x0f172a);
  const eyeWhiteMat = mats.white;
  const pupilMat = mats.get('pupil', 0x09090b);

  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Ground shadow
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.58, 14), mats.shadowBlob);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.16;
  root.add(shadow);

  // Determine outfit materials
  let torsoMat: THREE.Material = mats.get(`shirt_${shirtColor}`, shirtColor);
  let sleeveMat: THREE.Material = torsoMat;
  let pantsMat: THREE.Material = mats.darkRoof;
  let capColor: number | null = null;
  let hairColor: number | null = 0x1e1b18;
  let angryFace = false;

  if (archetype === 'hero') {
    torsoMat = mats.gTieWhiteShirt;
    sleeveMat = mats.white;
    pantsMat = mats.get('heroPants', 0x1e293b);
    capColor = 0x0f766e; // Pine Teal Hero Cap
    hairColor = 0x1c1917;
  } else if (archetype === 'worker') {
    // STRICT: White Dress with small "G Tie" chest logo + Red Cap
    torsoMat = mats.gTieWhiteShirt;
    sleeveMat = mats.white;
    pantsMat = mats.get('workerPants', 0x1e293b);
    capColor = 0xdc2626;
  } else if (archetype === 'manager') {
    // White "G Tie" Shirt + Gold Manager Cap
    torsoMat = mats.gTieWhiteShirt;
    sleeveMat = mats.white;
    pantsMat = mats.get('mgrPants', 0x0f172a);
    capColor = 0xf59e0b;
  } else if (archetype === 'cleaner') {
    // White "G Tie" Shirt + Red Cap + Teal apron
    torsoMat = mats.gTieWhiteShirt;
    sleeveMat = mats.white;
    pantsMat = mats.get('cleanPants', 0x334155);
    capColor = 0xdc2626;
  } else if (archetype === 'police') {
    torsoMat = mats.get('policeBlue', 0x1d4ed8);
    sleeveMat = torsoMat;
    pantsMat = mats.get('policeDark', 0x0f172a);
    capColor = 0x1e3a8a;
  } else if (archetype === 'guard') {
    torsoMat = mats.get('guardNavy', 0x0f172a);
    sleeveMat = mats.get('guardSleeve', 0x1e293b);
    pantsMat = mats.darkRoof;
    capColor = 0x0f766e;
  } else if (archetype === 'soldier') {
    torsoMat = mats.get('armyArmor', weaponTier >= 5 ? 0x0f766e : 0x166534);
    sleeveMat = mats.get('armySleeve', 0x14532d);
    pantsMat = mats.get('armyPants', 0x1e293b);
    capColor = weaponTier >= 5 ? 0xf59e0b : 0x14532d;
  } else if (archetype === 'thief') {
    torsoMat = mats.get('thiefBlack', 0x18181b);
    sleeveMat = torsoMat;
    pantsMat = mats.get('thiefPants', 0x27272a);
    capColor = 0x09090b;
    angryFace = true;
  } else if (archetype === 'rival_guard') {
    torsoMat = mats.get('rivalArmor', 0x7f1d1d);
    sleeveMat = mats.get('rivalSleeve', 0x450a0a);
    pantsMat = mats.get('rivalPants', 0x18181b);
    capColor = 0x450a0a;
    angryFace = true;
  } else if (archetype === 'rival_boss') {
    torsoMat = mats.get('bossCoat', 0x450a0a);
    sleeveMat = mats.get('bossSleeve', 0x7f1d1d);
    pantsMat = mats.get('bossPants', 0x09090b);
    capColor = 0xf59e0b;
    angryFace = true;
  }

  // ---- LEGS WITH SHOES (Pivot at hip y=0.72) ----
  const buildLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.72, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.56, 0.22), pantsMat);
    upper.position.y = -0.28;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.32), shoeMat);
    shoe.position.set(0, -0.62, 0.05);
    leg.add(upper, shoe);
    root.add(leg);
    return leg;
  };
  const leftLeg = buildLeg(-0.16);
  const rightLeg = buildLeg(0.16);

  // ---- TORSO, BELT, COLLAR & EXTRAS ----
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.78, 0.38), torsoMat);
  torso.position.y = 1.12;
  bodyGroup.add(torso);

  // Belt with gold buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 0.4), shoeMat);
  belt.position.y = 0.76;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.06), mats.goldBright);
  buckle.position.set(0, 0.76, 0.2);
  bodyGroup.add(belt, buckle);

  if (archetype === 'hero') {
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.06), mats.pineTeal);
    apron.position.set(0, 0.92, 0.2);
    bodyGroup.add(apron);
  } else if (archetype === 'police') {
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.05), mats.goldBright);
    badge.position.set(0.18, 1.26, 0.2);
    bodyGroup.add(badge);
  } else if (archetype === 'guard') {
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.44), mats.pineTeal);
    vest.position.y = 1.15;
    bodyGroup.add(vest);
  } else if (archetype === 'soldier' && weaponTier >= 4) {
    const chestPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.54, 0.46),
      weaponTier >= 5 ? mats.goldBright : mats.steel
    );
    chestPlate.position.y = 1.18;
    bodyGroup.add(chestPlate);
  } else if (archetype === 'rival_boss') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.0, 0.08), mats.saleCoral);
    cape.position.set(0, 0.96, -0.23);
    bodyGroup.add(cape);
  }

  // ---- ARMS WITH SLEEVES, HANDS & WEAPON MOUNTS (Pivot at shoulder y=1.42) ----
  const buildArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 1.42, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.2), sleeveMat);
    sleeve.position.y = -0.2;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.18, 0.17), skinMat);
    hand.position.y = -0.48;
    arm.add(sleeve, hand);
    bodyGroup.add(arm);
    return arm;
  };
  const leftArm = buildArm(-0.45);
  const rightArm = buildArm(0.45);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.5, 0.14);
  rightArm.add(weaponMount);

  const shieldMount = new THREE.Group();
  shieldMount.position.set(-0.08, -0.35, 0.14);
  leftArm.add(shieldMount);

  // Hidden smartphone in right hand (shown when customer gets angry and calls!)
  const phoneMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.03), mats.darkRoof);
  const phoneScreen = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.035), mats.coastalBlue);
  phoneMesh.add(phoneScreen);
  phoneMesh.position.set(0, -0.45, 0.14);
  phoneMesh.visible = false;
  rightArm.add(phoneMesh);

  // ---- NECK, SCULPTED HEAD, EARS & EXPRESSIVE FACE ----
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.16, 8), skinMat);
  neck.position.y = 1.56;
  bodyGroup.add(neck);

  const head = new THREE.Group();
  head.position.y = 1.88;
  bodyGroup.add(head);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.48), skinMat);
  head.add(cranium);

  // Ears
  const earGeo = new THREE.BoxGeometry(0.08, 0.14, 0.1);
  const leftEar = new THREE.Mesh(earGeo, skinMat);
  leftEar.position.set(-0.27, 0.0, 0);
  const rightEar = new THREE.Mesh(earGeo, skinMat);
  rightEar.position.set(0.27, 0.0, 0);
  head.add(leftEar, rightEar);

  // Thief eye mask
  if (archetype === 'thief') {
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.5), shoeMat);
    mask.position.set(0, 0.04, 0.01);
    head.add(mask);
  }

  // Eyes (White sclera + crisp dark pupils)
  [-0.12, 0.12].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.04), eyeWhiteMat);
    sclera.position.set(ex, 0.04, 0.24);
    const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.05), pupilMat);
    pupil.position.set(ex, 0.04, 0.25);
    head.add(sclera, pupil);

    // Eyebrows (angled for thieves/villains, friendly for others)
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.04), shoeMat);
    brow.position.set(ex, 0.13, 0.25);
    if (angryFace) brow.rotation.z = ex < 0 ? -0.28 : 0.28;
    head.add(brow);
  });

  // Subtle nose & mouth
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.07), skinMat);
  nose.position.set(0, -0.02, 0.26);
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.035, 0.04),
    mats.get(angryFace ? 'mouthDark' : 'mouthWarm', angryFace ? 0x450a0a : 0x9a3412)
  );
  mouth.position.set(0, -0.13, 0.245);
  head.add(nose, mouth);

  // Hair / Cap / Crown
  if (isVip) {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.14, 0.51), mats.get('hairDark', 0x292524));
    hair.position.y = 0.25;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.22, 6), mats.goldBright);
    crown.position.y = 0.42;
    head.add(hair, crown);
  } else if (capColor !== null) {
    const capMat = mats.get(`cap_${capColor}`, capColor);
    const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.54), capMat);
    capTop.position.y = 0.27;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.24), capMat);
    brim.position.set(0, 0.2, 0.32);
    head.add(capTop, brim);

    if (archetype === 'police' || archetype === 'guard') {
      const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), mats.goldBright);
      emblem.position.set(0, 0.27, 0.28);
      head.add(emblem);
    }
  } else if (hairColor !== null) {
    const hairPalette = [0x1c1917, 0x451a03, 0x713f12, 0x292524];
    const hCol = hairPalette[(options.skinIndex ?? 0) % hairPalette.length];
    const hairMat = mats.get(`hair_${hCol}`, hCol);
    const topHair = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.52), hairMat);
    topHair.position.y = 0.26;
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.36, 0.12), hairMat);
    backHair.position.set(0, 0.1, -0.22);
    head.add(topHair, backHair);
  }

  // Equip weapon if requested
  if (weaponTier > 0) {
    attachWeaponToRig({ weaponMount, shieldMount }, weaponTier, mats);
  } else if (archetype === 'thief' || archetype === 'rival_guard') {
    attachWeaponToRig({ weaponMount, shieldMount }, archetype === 'thief' ? 3 : 4, mats);
  } else if (archetype === 'rival_boss') {
    attachWeaponToRig({ weaponMount, shieldMount }, 5, mats);
  } else if (archetype === 'police' || archetype === 'guard') {
    attachWeaponToRig({ weaponMount, shieldMount }, 3, mats);
  }

  if (scale !== 1) {
    root.scale.set(scale, scale, scale);
  }

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponMount,
    shieldMount,
    phoneMesh,
  };
}

export function attachWeaponToRig(
  mounts: { weaponMount: THREE.Group; shieldMount: THREE.Group },
  tier: WeaponTier,
  mats: MaterialLibrary
) {
  while (mounts.weaponMount.children.length > 0) {
    mounts.weaponMount.remove(mounts.weaponMount.children[0]);
  }
  while (mounts.shieldMount.children.length > 0) {
    mounts.shieldMount.remove(mounts.shieldMount.children[0]);
  }

  if (tier === 0) return;

  if (tier === 1 || tier === 2) {
    // Low-poly Arcade Sword
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), mats.wood);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.09), mats.goldBright);
    guard.position.set(0, 0.1, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.04), mats.white);
    blade.position.set(0, 0.46, 0);
    const sword = new THREE.Group();
    sword.add(handle, guard, blade);
    sword.rotation.x = Math.PI / 2;
    mounts.weaponMount.add(sword);

    if (tier === 2) {
      // Tactical Shield on Left Arm
      const shield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 0.44), mats.pineTeal);
      const boss = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.18), mats.goldBright);
      mounts.shieldMount.add(shield, boss);
    }
    return;
  }

  if (tier === 3) {
    // Compact Arcade Blaster Pistol
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.08), mats.darkRoof);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.34), mats.steel);
    barrel.position.set(0, 0.07, 0.12);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.06), mats.amberGold);
    tip.position.set(0, 0.07, 0.3);
    mounts.weaponMount.add(grip, barrel, tip);
    return;
  }

  // Tier 4 (Tactical Rifle) & Tier 5 (Golden Heavy Rifle + Energy Shield)
  const isGold = tier >= 5;
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.13, 0.62),
    isGold ? mats.goldBright : mats.darkRoof
  );
  body.position.set(0, 0.04, 0.22);
  const muzzle = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.07, 0.24),
    isGold ? mats.pineTealLight : mats.steel
  );
  muzzle.position.set(0, 0.06, 0.6);
  const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.18, 0.1), mats.darkRoof);
  mag.position.set(0, -0.09, 0.22);
  mounts.weaponMount.add(body, muzzle, mag);

  if (isGold) {
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.48), mats.goldBright);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.24), mats.pineTealLight);
    mounts.shieldMount.add(shield, core);
  }
}
