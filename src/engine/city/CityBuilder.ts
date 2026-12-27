import * as THREE from 'three';
import {
  CITY_1_ENTITIES,
  CITY_PALETTE,
  CITY_ROADS,
  CITY_THEMES,
  CityEntityConfig,
  CityThemeId,
  PrefabType,
  ZoneId,
} from '@/data/cities/city1-brew-city';
import { NewBusinessPrefabType } from '@/data/businesses/four-new-businesses';
import { MaterialLibrary } from './Materials';
import {
  AnimatedRefs,
  buildLockedSilhouette,
  buildUnlockedPrefab,
  BuiltEntity,
} from './Prefabs';
import { buildNewBusinessPrefab } from './BusinessPrefabs';

export type TimeOfDayLabel = 'Day' | 'Sunset' | 'Night' | 'Dawn';

export interface SolidColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface TrafficCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  speed: number;
  min: number;
  max: number;
}

interface ConfettiPiece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface PadVisual {
  label: string;
  cost: number;
  lastPaid: number;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  fillBar: THREE.Mesh;
}

export interface NextGoalInfo {
  id: string;
  label: string;
  cost: number;
  zone: ZoneId;
  padWorldPos: THREE.Vector3;
}

function fmtShortMoney(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${Math.floor(n).toLocaleString()}`;
}

function isNewBusinessPrefab(p: PrefabType): p is NewBusinessPrefabType {
  return p === 'timber_furniture' || p === 'restaurant_lodge' || p === 'city_hospital' || p === 'mega_mall';
}

export class CityBuilder {
  public readonly scene: THREE.Scene;
  public readonly mats = new MaterialLibrary();
  public readonly entities = new Map<string, BuiltEntity>();
  public readonly clickablePads: THREE.Object3D[] = [];

  public isBorderGateOpen = false;
  public rivalCityConquered = false;

  private readonly animRefs: AnimatedRefs = { conveyorItems: [], yachts: [], padlocks: [] };
  private readonly traffic: TrafficCar[] = [];
  private readonly confetti: ConfettiPiece[] = [];
  private readonly padVisuals = new Map<string, PadVisual>();
  private readonly nextGoalBeacon = new THREE.Group();
  private readonly cachedColliders: SolidColliderBox[] = [];

  // City Perimeter Wall + War Gate Doors + Shadow City Fortress
  private readonly cityPerimeterWall = new THREE.Group();
  private readonly borderGateDoors = new THREE.Group();
  private readonly shadowCityGroup = new THREE.Group();
  private readonly shadowConqueredSign = new THREE.Group();
  private shadowBossSignMesh?: THREE.Mesh;
  private shadowGateBanner?: THREE.Mesh;

  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private landMesh!: THREE.Mesh;
  private oceanMesh!: THREE.Mesh;
  private lampBulbMat!: THREE.MeshLambertMaterial;

  private activeTheme: CityThemeId = 'brew-city';
  private dayCyclePhase = 0.08;
  private elapsed = 0;
  private readonly skyColor = new THREE.Color(CITY_PALETTE.skyClear);
  private readonly cDay = new THREE.Color();
  private readonly cSunset = new THREE.Color();
  private readonly cNight = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.setupAtmosphere();
    this.buildTerrainAndOcean();
    this.buildRoadNetwork();
    this.buildInstancedProps();
    this.buildAmbientTraffic();
    this.buildShadowCityFortress();
    this.buildCityPerimeterWall();
    this.buildAllZones();
    this.buildNextGoalBeacon();
    this.refreshNextGoalBeacon();
    this.rebuildSolidColliders();
  }

  private setupAtmosphere() {
    this.scene.background = this.skyColor;
    this.scene.fog = new THREE.FogExp2(CITY_PALETTE.skyClear, 0.0022);

    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xfef3c7, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
    this.sunLight.position.set(60, 95, 50);
    this.scene.add(this.sunLight);
  }

  public setCityTheme(theme: CityThemeId) {
    this.activeTheme = theme;
    const t = CITY_THEMES[theme];
    if (this.landMesh) {
      (this.landMesh.material as THREE.MeshLambertMaterial).color.setHex(t.grass);
    }
    if (this.oceanMesh) {
      (this.oceanMesh.material as THREE.MeshLambertMaterial).color.setHex(t.ocean);
    }
    this.updateDayNightLighting(0);
  }

  public cycleTimeOfDay(): TimeOfDayLabel {
    if (this.dayCyclePhase < 0.42) this.dayCyclePhase = 0.48;
    else if (this.dayCyclePhase < 0.62) this.dayCyclePhase = 0.72;
    else if (this.dayCyclePhase < 0.88) this.dayCyclePhase = 0.92;
    else this.dayCyclePhase = 0.1;
    this.updateDayNightLighting(0);
    return this.getTimeOfDay();
  }

  public getTimeOfDay(): TimeOfDayLabel {
    if (this.dayCyclePhase < 0.44) return 'Day';
    if (this.dayCyclePhase < 0.62) return 'Sunset';
    if (this.dayCyclePhase < 0.88) return 'Night';
    return 'Dawn';
  }

  private updateDayNightLighting(dt: number) {
    this.dayCyclePhase = (this.dayCyclePhase + dt / 240) % 1;
    const theme = CITY_THEMES[this.activeTheme];
    this.cDay.setHex(theme.daySky);
    this.cSunset.setHex(theme.sunsetSky);
    this.cNight.setHex(theme.nightSky);

    let sunIntensity = 1.15;
    let hemiIntensity = 1.0;
    let lampGlow = 0.3;

    if (this.dayCyclePhase < 0.42) {
      this.skyColor.copy(this.cDay);
    } else if (this.dayCyclePhase < 0.56) {
      const k = (this.dayCyclePhase - 0.42) / 0.14;
      this.skyColor.copy(this.cDay).lerp(this.cSunset, k);
      sunIntensity = THREE.MathUtils.lerp(1.15, 0.85, k);
      hemiIntensity = THREE.MathUtils.lerp(1.0, 0.75, k);
      lampGlow = THREE.MathUtils.lerp(0.3, 0.95, k);
    } else if (this.dayCyclePhase < 0.68) {
      const k = (this.dayCyclePhase - 0.56) / 0.12;
      this.skyColor.copy(this.cSunset).lerp(this.cNight, k);
      sunIntensity = THREE.MathUtils.lerp(0.85, 0.35, k);
      hemiIntensity = THREE.MathUtils.lerp(0.75, 0.48, k);
      lampGlow = THREE.MathUtils.lerp(0.95, 1.5, k);
    } else if (this.dayCyclePhase < 0.88) {
      this.skyColor.copy(this.cNight);
      sunIntensity = 0.35;
      hemiIntensity = 0.48;
      lampGlow = 1.5;
    } else {
      const k = (this.dayCyclePhase - 0.88) / 0.12;
      this.skyColor.copy(this.cNight).lerp(this.cDay, k);
      sunIntensity = THREE.MathUtils.lerp(0.35, 1.15, k);
      hemiIntensity = THREE.MathUtils.lerp(0.48, 1.0, k);
      lampGlow = THREE.MathUtils.lerp(1.5, 0.3, k);
    }

    this.scene.background = this.skyColor;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this.skyColor);
    }
    this.sunLight.intensity = sunIntensity;
    this.hemiLight.intensity = hemiIntensity;
    if (this.lampBulbMat) {
      this.lampBulbMat.emissiveIntensity = lampGlow;
    }
  }

  private buildTerrainAndOcean() {
    // Extended land covering G Tie City (-115..+98) + Shadow Rival City (+100..+170)
    this.landMesh = new THREE.Mesh(
      new THREE.BoxGeometry(330, 1, 315),
      new THREE.MeshLambertMaterial({ color: CITY_PALETTE.parkGrass })
    );
    this.landMesh.position.set(28, -0.5, -38);
    this.scene.add(this.landMesh);

    const promenade = new THREE.Mesh(new THREE.BoxGeometry(176, 0.24, 40), this.mats.sidewalk);
    promenade.position.set(0, 0.02, -155);
    this.scene.add(promenade);

    this.oceanMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(440, 180),
      new THREE.MeshLambertMaterial({ color: CITY_PALETTE.coastalBlue })
    );
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.set(28, -0.15, -264);
    this.scene.add(this.oceanMesh);

    const harborBay = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), this.mats.coastalBlue);
    harborBay.rotation.x = -Math.PI / 2;
    harborBay.position.set(-58, 0.16, -172);
    this.scene.add(harborBay);

    // Starting G Tie Tea Cart Pad
    const z1Pad = new THREE.Mesh(new THREE.BoxGeometry(26, 0.2, 14), this.mats.sidewalk);
    z1Pad.position.set(0, 0.04, 3);
    this.scene.add(z1Pad);

    // Front Southside Plazas (Central + Timber West + Lodge East + Outer Hospital/Mall)
    const southPlaza = new THREE.Mesh(new THREE.BoxGeometry(84, 0.2, 30), this.mats.sidewalk);
    southPlaza.position.set(0, 0.03, 35);
    this.scene.add(southPlaza);

    const timberPad = new THREE.Mesh(new THREE.BoxGeometry(30, 0.2, 29), this.mats.sidewalk);
    timberPad.position.set(-66, 0.03, 35);
    this.scene.add(timberPad);

    const lodgePad = new THREE.Mesh(new THREE.BoxGeometry(30, 0.2, 29), this.mats.sidewalk);
    lodgePad.position.set(66, 0.03, 35);
    this.scene.add(lodgePad);

    const outerSouthPad = new THREE.Mesh(new THREE.BoxGeometry(96, 0.2, 29), this.mats.sidewalk);
    outerSouthPad.position.set(0, 0.03, 73);
    this.scene.add(outerSouthPad);

    // Police & Army East Pads
    const eastDefPad = new THREE.Mesh(new THREE.BoxGeometry(24, 0.2, 40), this.mats.sidewalk);
    eastDefPad.position.set(76, 0.03, -10);
    this.scene.add(eastDefPad);

    // Downtown Grand Avenue Sidewalks & Median
    [-11, 11].forEach((sx) => {
      const walk = new THREE.Mesh(new THREE.BoxGeometry(4, 0.2, 85), this.mats.sidewalk);
      walk.position.set(sx, 0.04, -82.5);
      this.scene.add(walk);
    });

    const median = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.26, 82), this.mats.grassDeep);
    median.position.set(0, 0.08, -82.5);
    this.scene.add(median);
  }

  // ==================== SHADOW RIVAL CITY (EAST BORDER: x = 100..162) ====================

  private buildShadowCityFortress() {
    const mats = this.mats;

    // Dark Volcanic Turf for Shadow City
    const rivalGround = new THREE.Mesh(
      new THREE.BoxGeometry(64, 0.24, 92),
      mats.get('shadowGround', 0x27272a)
    );
    rivalGround.position.set(132, 0.04, 15);
    this.shadowCityGroup.add(rivalGround);

    // Rival Entry Gate Archway at x = 102, z = 15 (Thieves emerge from here!)
    [-6.5, 6.5].forEach((tz) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 7.5, 2.6), mats.rivalWall);
      pillar.position.set(102, 3.85, 15 + tz);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.65, 3.0), mats.rivalTrim);
      cap.position.set(102, 7.8, 15 + tz);
      this.shadowCityGroup.add(pillar, cap);
    });
    const arch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 15.6), mats.rivalWall);
    arch.position.set(102, 7.2, 15);
    this.shadowCityGroup.add(arch);

    this.shadowGateBanner = mats.createSignMesh('SHADOW CITY GATE', 10.5, 1.9, '#7F1D1D', '#FEF08A', 'THIEF TERRITORY');
    this.shadowGateBanner.position.set(100.5, 7.2, 15);
    this.shadowGateBanner.rotation.y = -Math.PI / 2;
    this.shadowCityGroup.add(this.shadowGateBanner);

    // Rival City Outer Perimeter Walls
    const northW = new THREE.Mesh(new THREE.BoxGeometry(62, 5.2, 1.4), mats.rivalWall);
    northW.position.set(132, 2.7, -30);
    const southW = new THREE.Mesh(new THREE.BoxGeometry(62, 5.2, 1.4), mats.rivalWall);
    southW.position.set(132, 2.7, 60);
    const eastW = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.2, 90), mats.rivalWall);
    eastW.position.set(162, 2.7, 15);
    this.shadowCityGroup.add(northW, southW, eastW);

    // 4 Rival Watchtowers
    [
      [114, -18],
      [114, 48],
      [152, -18],
      [152, 48],
    ].forEach(([tx, tz]) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(6.5, 10, 6.5), mats.rivalWall);
      tower.position.set(tx, 5.1, tz);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 7.2), mats.rivalTrim);
      crown.position.set(tx, 10.4, tz);
      this.shadowCityGroup.add(tower, crown);
    });

    // Rival Boss Citadel (Main Villain Fortress at x = 148, z = 15)
    const citadelBase = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 24), mats.rivalWall);
    citadelBase.position.set(148, 6.1, 15);
    const citadelTrim = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.1, 24.8), mats.rivalTrim);
    citadelTrim.position.set(148, 12.5, 15);
    const spire = new THREE.Mesh(new THREE.BoxGeometry(8, 11, 10), mats.darkRoof);
    spire.position.set(150, 17.5, 15);
    this.shadowCityGroup.add(citadelBase, citadelTrim, spire);

    this.shadowBossSignMesh = mats.createSignMesh('SHADOW BOSS HQ', 14.5, 2.8, '#991B1B', '#FEF08A', 'FINAL WAR • $5B');
    this.shadowBossSignMesh.position.set(139.6, 9.6, 15);
    this.shadowBossSignMesh.rotation.y = -Math.PI / 2;
    this.shadowCityGroup.add(this.shadowBossSignMesh);

    // Victory G Tie Empire Sign (hidden until Final War is won!)
    const vicSign = mats.createSignMesh('G TIE EMPIRE', 15.5, 3.2, '#0F766E', '#FEF08A', 'GAMERKIE • $5B WON!');
    vicSign.position.set(139.5, 9.8, 15);
    vicSign.rotation.y = -Math.PI / 2;
    const vicGate = mats.createSignMesh('G TIE EAST CITY', 11.0, 2.0, '#0F766E', '#FEF08A', 'CONQUERED!');
    vicGate.position.set(100.4, 7.3, 15);
    vicGate.rotation.y = -Math.PI / 2;
    this.shadowConqueredSign.add(vicSign, vicGate);
    this.shadowConqueredSign.visible = false;
    this.shadowCityGroup.add(this.shadowConqueredSign);

    this.scene.add(this.shadowCityGroup);
  }

  // ==================== G TIE CITY PERIMETER WALL + HEAVY WAR GATE ====================

  private buildCityPerimeterWall() {
    const mats = this.mats;

    // East Fortification Wall at x = 96 (Split north & south of Brew Street gate z = 15)
    const eastNorth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.2, 134), mats.wallCool);
    eastNorth.position.set(96, 2.7, -60);
    const eastNorthTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 134), mats.pineTeal);
    eastNorthTop.position.set(96, 5.5, -60);

    const eastSouth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.2, 82), mats.wallCool);
    eastSouth.position.set(96, 2.7, 64);
    const eastSouthTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 82), mats.pineTeal);
    eastSouthTop.position.set(96, 5.5, 64);

    // South Fortification Wall at z = 104
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(194, 4.8, 1.8), mats.wallCool);
    southWall.position.set(0, 2.5, 104);
    const southTop = new THREE.Mesh(new THREE.BoxGeometry(194, 0.55, 2.1), mats.pineTeal);
    southTop.position.set(0, 5.1, 104);

    // West Fortification Wall at x = -96
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.8, 232), mats.wallCool);
    westWall.position.set(-96, 2.5, -12);
    const westTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 232), mats.pineTeal);
    westTop.position.set(-96, 5.1, -12);

    this.cityPerimeterWall.add(
      eastNorth,
      eastNorthTop,
      eastSouth,
      eastSouthTop,
      southWall,
      southTop,
      westWall,
      westTop
    );

    // Heavy Sliding Steel War Gate Doors at x = 96, z = 15
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 5.5), mats.darkRoof);
    doorL.position.set(96, 3.2, 12.2);
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 5.5), mats.darkRoof);
    doorR.position.set(96, 3.2, 17.8);
    const barL = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.65, 5.5), mats.goldBright);
    barL.position.set(96, 3.4, 12.2);
    const barR = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.65, 5.5), mats.goldBright);
    barR.position.set(96, 3.4, 17.8);
    this.borderGateDoors.add(doorL, doorR, barL, barR);
    this.cityPerimeterWall.add(this.borderGateDoors);

    this.cityPerimeterWall.visible = false;
    this.scene.add(this.cityPerimeterWall);
  }

  public isCityWallBuilt(): boolean {
    return Boolean(this.entities.get('z6_city_wall_gate')?.unlocked);
  }

  public setBorderGateOpen(open: boolean) {
    this.isBorderGateOpen = open;
    this.borderGateDoors.visible = !open;
    this.rebuildSolidColliders();
  }

  public conquerRivalCity() {
    if (this.rivalCityConquered) return;
    this.rivalCityConquered = true;
    if (this.shadowBossSignMesh) this.shadowBossSignMesh.visible = false;
    if (this.shadowGateBanner) this.shadowGateBanner.visible = false;
    this.shadowConqueredSign.visible = true;
    this.spawnConfetti(new THREE.Vector3(132, 8, 15));
    this.spawnConfetti(new THREE.Vector3(118, 6, 15));
  }

  public getRivalFortressCenter(): THREE.Vector3 {
    return new THREE.Vector3(132, 0, 15);
  }

  private buildRoadNetwork() {
    const dashGeoX = new THREE.BoxGeometry(2.6, 0.04, 0.28);
    const dashGeoZ = new THREE.BoxGeometry(0.28, 0.04, 2.6);

    CITY_ROADS.forEach((r) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.08, r.depth), this.mats.asphalt);
      mesh.position.set(r.x, 0.04, r.z);
      this.scene.add(mesh);

      if (r.dashesAxis === 'x') {
        for (let dx = -r.width / 2 + 4; dx < r.width / 2 - 4; dx += 6) {
          const dash = new THREE.Mesh(dashGeoX, this.mats.warmCream);
          dash.position.set(r.x + dx, 0.09, r.z);
          this.scene.add(dash);
        }
      } else if (r.dashesAxis === 'z') {
        for (let dz = -r.depth / 2 + 4; dz < r.depth / 2 - 4; dz += 6) {
          const dash = new THREE.Mesh(dashGeoZ, this.mats.warmCream);
          dash.position.set(r.x, 0.09, r.z + dz);
          this.scene.add(dash);
        }
      }
    });

    const stripeGeo = new THREE.BoxGeometry(0.65, 0.05, 3.2);
    [
      [-66, 15],
      [-24, 15],
      [0, 15],
      [24, 15],
      [66, 15],
      [-66, 54],
      [-26, 54],
      [0, 54],
      [26, 54],
      [66, 54],
      [-26, 91],
      [26, 91],
      [-5.5, -36],
      [5.5, -36],
      [0, -130],
    ].forEach(([cx, cz]) => {
      for (let i = -2; i <= 2; i++) {
        const s = new THREE.Mesh(stripeGeo, this.mats.white);
        s.position.set(cx + i * 1.2, 0.09, cz);
        this.scene.add(s);
      }
    });
  }

  private buildInstancedProps() {
    const treePositions: [number, number][] = [];
    for (let z = -120; z <= -46; z += 11) treePositions.push([0, z]);
    for (let x = -90; x <= 90; x += 15) {
      treePositions.push([x, 100]);
      treePositions.push([x, -30.5]);
    }
    for (let z = -124; z <= 94; z += 15) {
      treePositions.push([-92, z]);
    }

    const count = treePositions.length;
    const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.36, 1.6, 6), this.mats.wood, count);
    const crown1 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 2.8, 7), this.mats.brewGreen, count);
    const crown2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.1, 2.2, 7), this.mats.grassDeep, count);

    const dummy = new THREE.Object3D();
    treePositions.forEach(([tx, tz], i) => {
      const scale = 0.85 + ((i * 37) % 10) * 0.04;
      dummy.position.set(tx, 0.8 * scale, tz);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 2.5 * scale, tz);
      dummy.updateMatrix();
      crown1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 3.8 * scale, tz);
      dummy.updateMatrix();
      crown2.setMatrixAt(i, dummy.matrix);
    });
    this.scene.add(trunkMesh, crown1, crown2);

    const lampPositions: [number, number][] = [];
    for (let x = -78; x <= 84; x += 18) {
      lampPositions.push([x, 9.4]);
      lampPositions.push([x, 20.6]);
      lampPositions.push([x, 49.4]);
      lampPositions.push([x, 86.5]);
      lampPositions.push([x, -124.5]);
    }
    for (let z = -118; z <= -46; z += 18) {
      lampPositions.push([-10.2, z]);
      lampPositions.push([10.2, z]);
    }

    this.lampBulbMat = new THREE.MeshLambertMaterial({
      color: CITY_PALETTE.goldBright,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.35,
    });

    const poleMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.1, 0.14, 4.4, 6),
      this.mats.darkRoof,
      lampPositions.length
    );
    const bulbMesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.36, 8, 8),
      this.lampBulbMat,
      lampPositions.length
    );

    lampPositions.forEach(([lx, lz], i) => {
      dummy.scale.set(1, 1, 1);
      dummy.position.set(lx, 2.2, lz);
      dummy.updateMatrix();
      poleMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(lx, 4.5, lz);
      dummy.updateMatrix();
      bulbMesh.setMatrixAt(i, dummy.matrix);
    });
    this.scene.add(poleMesh, bulbMesh);
  }

  private buildAmbientTraffic() {
    const carColors = [0x3b82f6, 0xf59e0b, 0x0f766e, 0x8b5cf6, 0x06b6d4, 0xf97316];

    const createCar = (color: number) => {
      const g = new THREE.Group();
      const bodyMat = this.mats.get(`car_${color}`, color);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.75, 4.0), bodyMat);
      chassis.position.y = 0.6;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.65, 2.1), this.mats.glass);
      cabin.position.set(0, 1.25, -0.2);
      // G Tie • Gamerkie roof taxi/city topper
      const topper = this.mats.createSignMesh('G TIE • GAMERKIE', 1.5, 0.42, '#0F766E', '#FEF08A');
      topper.position.set(0, 1.78, -0.2);
      g.add(chassis, cabin, topper);
      return g;
    };

    const routes: Array<{ x: number; z: number; axis: 'x' | 'z'; speed: number; min: number; max: number }> = [
      { x: -60, z: 12.6, axis: 'x', speed: 8.2, min: -90, max: 90 },
      { x: 15, z: 12.6, axis: 'x', speed: 7.4, min: -90, max: 90 },
      { x: 45, z: 17.4, axis: 'x', speed: -7.8, min: -90, max: 90 },
      { x: -35, z: 52.2, axis: 'x', speed: 7.8, min: -90, max: 90 },
      { x: 35, z: 55.8, axis: 'x', speed: -7.8, min: -90, max: 90 },
      { x: -45, z: 89.2, axis: 'x', speed: 8.2, min: -90, max: 90 },
      { x: 45, z: 92.8, axis: 'x', speed: -8.2, min: -90, max: 90 },
      { x: -30, z: -34.2, axis: 'x', speed: 7.8, min: -68, max: 68 },
      { x: 30, z: -37.8, axis: 'x', speed: -7.4, min: -68, max: 68 },
      { x: 5.5, z: -55, axis: 'z', speed: -8.2, min: -124, max: -41 },
      { x: -20, z: -127.6, axis: 'x', speed: 8.8, min: -84, max: 84 },
    ];

    routes.forEach((rt, idx) => {
      const mesh = createCar(carColors[idx % carColors.length]);
      mesh.position.set(rt.x, 0.1, rt.z);
      if (rt.axis === 'x') mesh.rotation.y = rt.speed > 0 ? Math.PI / 2 : -Math.PI / 2;
      else mesh.rotation.y = rt.speed > 0 ? 0 : Math.PI;
      this.scene.add(mesh);
      this.traffic.push({ mesh, axis: rt.axis, speed: rt.speed, min: rt.min, max: rt.max });
    });
  }

  // STRICT SOLID COLLIDERS: Tables, Counters, Walls (leaving Doorways open!) & City Border Wall
  public rebuildSolidColliders() {
    this.cachedColliders.length = 0;

    // Zone 1 Core Stations
    this.cachedColliders.push(
      { minX: -5.9, maxX: -2.1, minZ: 0.8, maxZ: 3.2 }, // Tea Cart
      { minX: -2.2, maxX: 2.2, minZ: 5.3, maxZ: 6.7 },  // Front Counter
      { minX: -7.6, maxX: -6.4, minZ: 1.4, maxZ: 2.6 }  // Trash Bin
    );

    // East Border Barrier: blocks player from walking into Shadow City unless War Gate is open!
    if (!this.isBorderGateOpen) {
      this.cachedColliders.push({ minX: 95.0, maxX: 97.5, minZ: -175, maxZ: 108 });
    } else {
      // Gate open at z = 10..20, walls north & south stay solid
      this.cachedColliders.push(
        { minX: 95.0, maxX: 97.5, minZ: -175, maxZ: 9.8 },
        { minX: 95.0, maxX: 97.5, minZ: 20.2, maxZ: 108 }
      );
    }

    const addRoomWallsWithDoor = (px: number, pz: number, w: number, d: number, doorGap: number) => {
      // Back wall (-d/2), Left wall (-w/2), Right wall (+w/2)
      this.cachedColliders.push(
        { minX: px - w / 2, maxX: px + w / 2, minZ: pz - d / 2 - 0.3, maxZ: pz - d / 2 + 0.55 },
        { minX: px - w / 2 - 0.25, maxX: px - w / 2 + 0.55, minZ: pz - d / 2, maxZ: pz + d / 2 },
        { minX: px + w / 2 - 0.55, maxX: px + w / 2 + 0.25, minZ: pz - d / 2, maxZ: pz + d / 2 }
      );
      // Front wall left & right of doorway
      const halfDoor = doorGap / 2;
      this.cachedColliders.push(
        { minX: px - w / 2, maxX: px - halfDoor, minZ: pz + d / 2 - 0.45, maxZ: pz + d / 2 + 0.25 },
        { minX: px + halfDoor, maxX: px + w / 2, minZ: pz + d / 2 - 0.45, maxZ: pz + d / 2 + 0.25 }
      );
    };

    this.entities.forEach((ent) => {
      if (!ent.unlocked) return;
      const [px, , pz] = ent.config.position;
      const [w, , d] = ent.config.size;
      const p = ent.config.prefab;

      // Solid Standing Tables (player walks around sides!)
      if (p === 'standing_table') {
        this.cachedColliders.push({ minX: px - 0.9, maxX: px + 0.9, minZ: pz - 0.9, maxZ: pz + 0.9 });
      }
      // Solid Indoor Dining Tables (3 tables per wing)
      else if (p === 'dining_set') {
        [-3.6, 0, 3.6].forEach((tx) => {
          this.cachedColliders.push({
            minX: px + tx - 1.05,
            maxX: px + tx + 1.05,
            minZ: pz - 1.05,
            maxZ: pz + 1.05,
          });
        });
      }
      // Room shells with framed center Doorway
      else if (
        p === 'cafe_shell' ||
        p === 'hq_office' ||
        p === 'factory_shell' ||
        p === 'merger_shop' ||
        p === 'police_station' ||
        p === 'army_barracks'
      ) {
        const doorGap = Math.min(6.4, Math.max(3.6, w * 0.26));
        addRoomWallsWithDoor(px, pz, w, d, doorGap);

        if (p === 'cafe_shell') {
          this.cachedColliders.push({ minX: -9.2, maxX: -1.8, minZ: -10.8, maxZ: -9.2 }); // Cafe Counter
        }
      }
      // 4 New Interactive Businesses: Walls with Doorway + Solid Display Counters + Display Tables
      else if (isNewBusinessPrefab(p)) {
        addRoomWallsWithDoor(px, pz, w, d, 6.8);
        if (p === 'timber_furniture') {
          this.cachedColliders.push(
            { minX: -72.2, maxX: -63.8, minZ: 36.4, maxZ: 38.0 },
            { minX: -59.8, maxX: -57.0, minZ: 32.0, maxZ: 34.0 }
          );
        } else if (p === 'restaurant_lodge') {
          this.cachedColliders.push(
            { minX: 57.8, maxX: 66.2, minZ: 36.4, maxZ: 38.0 },
            { minX: 56.3, maxX: 58.7, minZ: 40.0, maxZ: 42.4 }
          );
        } else if (p === 'city_hospital') {
          this.cachedColliders.push({ minX: -35.2, maxX: -26.8, minZ: 73.4, maxZ: 75.0 });
        } else if (p === 'mega_mall') {
          this.cachedColliders.push(
            { minX: 18.9, maxX: 30.1, minZ: 73.4, maxZ: 75.0 },
            { minX: 12.6, maxX: 16.4, minZ: 76.7, maxZ: 78.3 },
            { minX: 35.6, maxX: 39.4, minZ: 76.7, maxZ: 78.3 }
          );
        }
      } else if (p === 'iced_tea_bar' || p === 'pastry_oven' || p === 'hr_desk') {
        this.cachedColliders.push({
          minX: px - w / 2,
          maxX: px + w / 2,
          minZ: pz - d / 2,
          maxZ: pz + d / 2,
        });
      }
    });
  }

  public getSolidColliders(): SolidColliderBox[] {
    return this.cachedColliders;
  }

  private drawPadCanvas(canvas: HTMLCanvasElement, label: string, paid: number, cost: number) {
    const ctx = canvas.getContext('2d')!;
    const w = canvas.width;
    const h = canvas.height;
    const remaining = Math.max(0, cost - paid);
    const pct = cost > 0 ? Math.min(1, paid / cost) : 0;

    ctx.fillStyle = paid > 0 ? '#0F172A' : '#0F766E';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = paid > 0 ? '#22C55E' : '#FEF08A';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 36px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase().slice(0, 22), w / 2, 50);

    if (paid > 0) {
      ctx.fillStyle = '#4ADE80';
      ctx.font = 'bold 32px system-ui, -apple-system, sans-serif';
      ctx.fillText(`PAID ${fmtShortMoney(paid)} / ${fmtShortMoney(cost)}`, w / 2, 106);

      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 32px system-ui, -apple-system, sans-serif';
      ctx.fillText(`LEFT: ${fmtShortMoney(remaining)}`, w / 2, 152);
    } else {
      ctx.fillStyle = '#FEF08A';
      ctx.font = 'bold 44px system-ui, -apple-system, sans-serif';
      ctx.fillText(`BUY ${fmtShortMoney(cost)}`, w / 2, 122);
    }

    const barX = 36;
    const barY = h - 38;
    const barW = w - 72;
    const barH = 20;
    ctx.fillStyle = '#334155';
    ctx.fillRect(barX, barY, barW, barH);
    if (pct > 0) {
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(barX, barY, Math.max(10, barW * pct), barH);
    }
  }

  private createDynamicUnlockPad(cfg: CityEntityConfig): THREE.Group {
    const group = new THREE.Group();

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.12, 2.9),
      this.mats.get('padRing', CITY_PALETTE.cashGreen, { transparent: true, opacity: 0.85, emissive: 0x16a34a })
    );
    base.position.y = 0.2;
    group.add(base);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 2.3), this.mats.warmCream);
    inner.position.y = 0.2;
    group.add(inner);

    const fillBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.17, 2.2), this.mats.cashGreen);
    fillBar.position.set(0, 0.21, 0);
    fillBar.scale.set(0.001, 1, 1);
    fillBar.visible = false;
    group.add(fillBar);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 224;
    this.drawPadCanvas(canvas, cfg.label, 0, cfg.cost);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const signMat = new THREE.MeshBasicMaterial({ map: texture });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.7), signMat);
    sign.position.set(0, 1.85, 0);
    sign.rotation.x = -0.35;
    group.add(sign);

    this.padVisuals.set(cfg.id, {
      label: cfg.label,
      cost: cfg.cost,
      lastPaid: 0,
      canvas,
      texture,
      fillBar,
    });

    return group;
  }

  public updatePadProgress(id: string, paid: number) {
    const vis = this.padVisuals.get(id);
    if (!vis) return;
    const clamped = Math.max(0, Math.min(vis.cost, Math.floor(paid)));
    if (clamped === vis.lastPaid && clamped > 0) return;

    vis.lastPaid = clamped;
    this.drawPadCanvas(vis.canvas, vis.label, clamped, vis.cost);
    vis.texture.needsUpdate = true;

    const pct = vis.cost > 0 ? clamped / vis.cost : 0;
    if (pct > 0.005) {
      vis.fillBar.visible = true;
      vis.fillBar.scale.set(pct, 1, 1);
      vis.fillBar.position.x = -1.1 * (1 - pct);
    } else {
      vis.fillBar.visible = false;
    }
  }

  private buildNextGoalBeacon() {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.4, 8), this.mats.goldBright);
    cone.rotation.x = Math.PI;
    cone.position.y = 4.2;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.1, 8), this.mats.goldBright);
    stem.position.y = 5.2;

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.7, 2.15, 24),
      this.mats.get('beaconRing', CITY_PALETTE.amberGold, { transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.22;

    this.nextGoalBeacon.add(cone, stem, ring);
    this.nextGoalBeacon.visible = false;
    this.scene.add(this.nextGoalBeacon);
  }

  public getNextBuyableEntity(): NextGoalInfo | null {
    const locked = Array.from(this.entities.values())
      .filter((e) => !e.unlocked && e.config.cost > 0 && e.padGroup)
      .sort((a, b) => {
        if (a.config.zone !== b.config.zone) return a.config.zone - b.config.zone;
        return a.config.cost - b.config.cost;
      });

    if (locked.length === 0) return null;
    const next = locked[0];
    const padWorldPos = new THREE.Vector3();
    next.padGroup!.getWorldPosition(padWorldPos);

    return {
      id: next.id,
      label: next.config.label,
      cost: next.config.cost,
      zone: next.config.zone,
      padWorldPos,
    };
  }

  public refreshNextGoalBeacon() {
    const next = this.getNextBuyableEntity();
    if (!next) {
      this.nextGoalBeacon.visible = false;
      return;
    }
    this.nextGoalBeacon.visible = true;
    this.nextGoalBeacon.position.set(next.padWorldPos.x, 0, next.padWorldPos.z);
  }

  private buildAllZones() {
    CITY_1_ENTITIES.forEach((cfg) => {
      const root = new THREE.Group();
      root.position.set(...cfg.position);
      if (cfg.rotationY) root.rotation.y = cfg.rotationY;

      const lockedGroup = buildLockedSilhouette(cfg, this.mats, this.animRefs);
      const unlockedGroup = isNewBusinessPrefab(cfg.prefab)
        ? buildNewBusinessPrefab(cfg.prefab, cfg.size, cfg.signText, this.mats)
        : buildUnlockedPrefab(cfg, this.mats, this.animRefs);
      const startUnlocked = Boolean(cfg.startUnlocked);

      lockedGroup.visible = !startUnlocked;
      unlockedGroup.visible = startUnlocked;
      root.add(lockedGroup, unlockedGroup);

      let padGroup: THREE.Group | undefined;
      if (!startUnlocked && cfg.cost > 0) {
        padGroup = this.createDynamicUnlockPad(cfg);
        const [ox, oz] = cfg.padOffset ?? [0, cfg.size[2] / 2 + 2.2];
        padGroup.position.set(ox, 0, oz);
        padGroup.userData = { entityId: cfg.id };
        padGroup.traverse((child) => {
          child.userData = { entityId: cfg.id };
        });
        root.add(padGroup);
        this.clickablePads.push(padGroup);
      }

      this.scene.add(root);
      this.entities.set(cfg.id, {
        id: cfg.id,
        config: cfg,
        root,
        lockedGroup,
        unlockedGroup,
        padGroup,
        unlocked: startUnlocked,
        popProgress: startUnlocked ? 1 : 0,
      });
    });
  }

  public syncWallVisibility() {
    this.cityPerimeterWall.visible = this.isCityWallBuilt();
  }

  public unlockEntity(id: string) {
    const ent = this.entities.get(id);
    if (!ent || ent.unlocked) return;

    ent.unlocked = true;
    ent.popProgress = 0.01;
    ent.lockedGroup.visible = false;
    ent.unlockedGroup.visible = true;
    ent.unlockedGroup.scale.set(1, 0.05, 1);
    if (ent.padGroup) ent.padGroup.visible = false;

    this.spawnConfetti(ent.root.position.clone().add(new THREE.Vector3(0, 3, 0)));

    if (id === 'z6_brew_tower_hq') {
      this.unlockEntity('z6_golden_cup');
      this.unlockEntity('z6_world_portal');
    }
    if (id === 'z6_city_wall_gate') {
      this.cityPerimeterWall.visible = true;
    }

    this.refreshNextGoalBeacon();
    this.rebuildSolidColliders();
  }

  public unlockUpToZone(maxZone: ZoneId) {
    this.entities.forEach((ent) => {
      if (ent.config.zone <= maxZone && !ent.unlocked) {
        this.unlockEntity(ent.id);
      }
    });
    this.syncWallVisibility();
    this.refreshNextGoalBeacon();
    this.rebuildSolidColliders();
  }

  public resetToActOne() {
    this.isBorderGateOpen = false;
    this.rivalCityConquered = false;
    this.borderGateDoors.visible = true;
    this.cityPerimeterWall.visible = false;
    if (this.shadowBossSignMesh) this.shadowBossSignMesh.visible = true;
    if (this.shadowGateBanner) this.shadowGateBanner.visible = true;
    this.shadowConqueredSign.visible = false;

    this.entities.forEach((ent) => {
      const keep = Boolean(ent.config.startUnlocked);
      ent.unlocked = keep;
      ent.popProgress = keep ? 1 : 0;
      ent.lockedGroup.visible = !keep;
      ent.unlockedGroup.visible = keep;
      ent.unlockedGroup.scale.set(1, 1, 1);
      if (ent.padGroup) ent.padGroup.visible = !keep;
      this.updatePadProgress(ent.id, 0);
    });
    this.refreshNextGoalBeacon();
    this.rebuildSolidColliders();
  }

  public getOwnershipStats() {
    let unlocked = 0;
    let total = 0;
    let passivePerSec = 0;
    this.entities.forEach((ent) => {
      total++;
      if (ent.unlocked) {
        unlocked++;
        passivePerSec += ent.config.passiveIncomePerSec ?? 0;
      }
    });
    return { unlocked, total, percent: Math.round((unlocked / total) * 100), passivePerSec };
  }

  private spawnConfetti(origin: THREE.Vector3) {
    const colors = [CITY_PALETTE.brewGreen, CITY_PALETTE.amberGold, CITY_PALETTE.cashGreen, 0xffffff];
    const geo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
    for (let i = 0; i < 18; i++) {
      const mat = this.mats.get(`conf_${i % 4}`, colors[i % 4]);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * 14, 7 + Math.random() * 8, (Math.random() - 0.5) * 14),
        life: 1.2,
      });
    }
  }

  public update(dt: number) {
    const clampedDt = Math.min(dt, 0.05);
    this.elapsed += clampedDt;
    this.updateDayNightLighting(clampedDt);

    this.entities.forEach((ent) => {
      if (ent.unlocked && ent.popProgress < 1) {
        ent.popProgress = Math.min(1, ent.popProgress + clampedDt * 2.6);
        const t = ent.popProgress;
        const s = t < 0.7 ? (t / 0.7) * 1.12 : 1.12 - ((t - 0.7) / 0.3) * 0.12;
        ent.unlockedGroup.scale.set(1, Math.max(0.05, s), 1);
      }
    });

    // Gentle spin on visible 3D padlocks on unpurchased plots
    this.animRefs.padlocks.forEach((lock) => {
      if (lock.parent?.visible) {
        lock.rotation.y += clampedDt * 1.1;
      }
    });

    if (this.nextGoalBeacon.visible) {
      const bob = Math.sin(this.elapsed * 4.2) * 0.45;
      this.nextGoalBeacon.children[0].position.y = 4.1 + bob;
      this.nextGoalBeacon.children[1].position.y = 5.1 + bob;
      this.nextGoalBeacon.children[0].rotation.y += clampedDt * 2.2;
      const ringPulse = 1 + Math.sin(this.elapsed * 4.5) * 0.1;
      this.nextGoalBeacon.children[2].scale.set(ringPulse, ringPulse, 1);
    }

    this.animRefs.conveyorItems.forEach((crate) => {
      crate.position.x += clampedDt * 3.0;
      if (crate.position.x > 13.5) crate.position.x = -13.5;
    });

    if (this.animRefs.goldenCup) {
      this.animRefs.goldenCup.rotation.y += clampedDt * 0.9;
      this.animRefs.goldenCup.position.y = 4.4 + Math.sin(this.elapsed * 2.2) * 0.25;
    }
    if (this.animRefs.portalRing) {
      this.animRefs.portalRing.rotation.z += clampedDt * 1.4;
    }

    this.animRefs.yachts.forEach((y, idx) => {
      y.position.y = 0.15 + Math.sin(this.elapsed * 2 + idx) * 0.14;
      y.rotation.z = Math.sin(this.elapsed * 1.5 + idx) * 0.04;
    });
    this.oceanMesh.position.y = -0.18 + Math.sin(this.elapsed * 1.2) * 0.06;

    if (this.animRefs.airplane) {
      this.animRefs.airplane.position.x += clampedDt * 7.5;
      if (this.animRefs.airplane.position.x > 18) {
        this.animRefs.airplane.position.x = -18;
      }
      const lift = Math.max(0, (this.animRefs.airplane.position.x - 4) * 0.35);
      this.animRefs.airplane.position.y = 0.2 + lift;
    }

    this.traffic.forEach((car) => {
      if (car.axis === 'x') {
        car.mesh.position.x += car.speed * clampedDt;
        if (car.mesh.position.x > car.max) car.mesh.position.x = car.min;
        if (car.mesh.position.x < car.min) car.mesh.position.x = car.max;
      } else {
        car.mesh.position.z += car.speed * clampedDt;
        if (car.mesh.position.z > car.max) car.mesh.position.z = car.min;
        if (car.mesh.position.z < car.min) car.mesh.position.z = car.max;
      }
    });

    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life -= clampedDt;
      c.vel.y -= 24 * clampedDt;
      c.mesh.position.addScaledVector(c.vel, clampedDt);
      c.mesh.rotation.x += 6 * clampedDt;
      c.mesh.rotation.y += 5 * clampedDt;
      if (c.life <= 0) {
        this.scene.remove(c.mesh);
        this.confetti.splice(i, 1);
      }
    }
  }

  public dispose() {
    this.padVisuals.forEach((v) => v.texture.dispose());
    this.padVisuals.clear();
    this.mats.dispose();
  }
}
