import * as THREE from 'three';
import { CityBuilder } from '@/engine/city/CityBuilder';
import {
  attachWeaponToRig,
  buildDetailedHumanoid,
  HumanoidRig,
  WeaponTier,
} from '@/engine/city/HumanoidBuilder';
import { MiniMapActor } from '@/engine/ai/AISystem';
import { ARMY_WEAPONS, FINAL_WAR_REWARD } from '@/engine/save/EmpireExpansionStore';

export type WarPhase = 'peace' | 'fighting' | 'victory';

export interface DefenseWarSnapshot {
  thiefActive: boolean;
  thiefStolenCash: number;
  thiefTargetName: string;
  nextRaidSeconds: number;
  cityWallProtected: boolean;
  policeCount: number;
  guardCount: number;
  armyCount: number;
  warPhase: WarPhase;
  bossHp: number;
  bossMaxHp: number;
  enemyGuardsLeft: number;
}

export interface DefenseWarCallbacks {
  onRobPlayerCash: (requestedAmount: number, locationName: string) => number;
  onRecoverCash: (recoveredAmount: number, bounty: number, caughtBy: string) => void;
  onBanner: (text: string) => void;
  onThiefCaught?: () => void;
  onWarVictory: (rewardAmount: number) => void;
  onCombatSpark?: (pos: THREE.Vector3, label?: string) => void;
}

interface ThiefAgent {
  id: number;
  rig: HumanoidRig;
  cashBag: THREE.Mesh;
  state: 'approaching' | 'robbing' | 'fleeing';
  targetPos: THREE.Vector3;
  targetName: string;
  robTimer: number;
  stolenCash: number;
  hp: number;
  walkCycle: number;
  speed: number;
}

interface DefenderAgent {
  key: string;
  kind: 'guard' | 'police';
  rig: HumanoidRig;
  patrolA: THREE.Vector3;
  patrolB: THREE.Vector3;
  goingToB: boolean;
  walkCycle: number;
  speed: number;
  attackCooldown: number;
}

interface ArmySoldierAgent {
  index: number;
  rig: HumanoidRig;
  hp: number;
  maxHp: number;
  walkCycle: number;
  attackCooldown: number;
  speed: number;
}

interface EnemyCombatant {
  id: number;
  isBoss: boolean;
  rig: HumanoidRig;
  hp: number;
  maxHp: number;
  hpBarFill: THREE.Mesh;
  walkCycle: number;
  attackCooldown: number;
  speed: number;
}

interface CombatSpark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
}

interface LaserBolt {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
}

const SHADOW_GATE_POS = new THREE.Vector3(102, 0, 15);
const BOSS_MAX_HP = 2400;

export class DefenseWarSystem {
  private readonly city: CityBuilder;
  private readonly callbacks: DefenseWarCallbacks;

  private readonly thieves: ThiefAgent[] = [];
  private readonly defenders: DefenderAgent[] = [];
  private readonly soldiers: ArmySoldierAgent[] = [];
  private readonly enemies: EnemyCombatant[] = [];
  private readonly sparks: CombatSpark[] = [];
  private readonly bolts: LaserBolt[] = [];

  private policeCar: THREE.Group | null = null;
  private policeCarSirenRed: THREE.Mesh | null = null;
  private policeCarSirenBlue: THREE.Mesh | null = null;
  private policeCarDir: 1 | -1 = -1;

  private guardCountTarget = 0;
  private policeCountTarget = 0;
  private armySquadTarget = 0;
  private armyWeaponTier: WeaponTier = 0;
  private armyArmorLevel = 0;

  private warPhase: WarPhase = 'peace';
  private nextRaidTimer = 55;
  private heroAttackCooldown = 0;
  private nextId = 1;
  private elapsed = 0;

  constructor(city: CityBuilder, callbacks: DefenseWarCallbacks) {
    this.city = city;
    this.callbacks = callbacks;
  }

  public syncConfig(cfg: {
    guardCount: number;
    policeCount: number;
    armySquadSize: number;
    armyWeaponTier: WeaponTier;
    armyArmorLevel: number;
    warWon: boolean;
  }) {
    this.guardCountTarget = cfg.guardCount;
    this.policeCountTarget = cfg.policeCount;
    this.armySquadTarget = cfg.armySquadSize;
    this.armyArmorLevel = cfg.armyArmorLevel;

    const weaponChanged = this.armyWeaponTier !== cfg.armyWeaponTier;
    this.armyWeaponTier = cfg.armyWeaponTier;

    if (cfg.warWon && this.warPhase !== 'victory') {
      this.warPhase = 'victory';
      this.city.conquerRivalCity();
      this.city.setBorderGateOpen(true);
    }

    this.ensureDefendersSpawned();
    this.ensurePoliceCarSpawned();
    this.ensureArmySpawned(weaponChanged);
  }

  public isWarActive(): boolean {
    return this.warPhase === 'fighting';
  }

  public getWarMarchTarget(): THREE.Vector3 | null {
    if (this.warPhase !== 'fighting') return null;
    if (this.enemies.length > 0) {
      return this.enemies[0].rig.root.position.clone();
    }
    return this.city.getRivalFortressCenter();
  }

  // ==================== START FINAL AUTOMATIC BOSS WAR ($5 BILLION!) ====================

  public startFinalWar(heroPos: THREE.Vector3): boolean {
    if (this.warPhase === 'fighting' || this.warPhase === 'victory') return false;

    // Clear any lingering street thieves
    this.thieves.forEach((t) => this.city.scene.remove(t.rig.root));
    this.thieves.length = 0;

    // Open the Heavy War Gate into Shadow City!
    this.city.setBorderGateOpen(true);
    this.warPhase = 'fighting';

    // Rally all Hero soldiers right behind Hero near the War Gate
    this.soldiers.forEach((s, idx) => {
      s.hp = s.maxHp;
      const row = Math.floor(idx / 3);
      const col = (idx % 3) - 1;
      s.rig.root.position.set(
        Math.min(92, Math.max(82, heroPos.x - 3 - row * 2.1)),
        0,
        15 + col * 2.2
      );
    });

    // Spawn 8 Shadow Guards + 1 Giant Shadow Boss inside Shadow City
    this.clearEnemies();
    const guardSpots: Array<[number, number]> = [
      [114, 10],
      [114, 20],
      [120, 6],
      [120, 15],
      [120, 24],
      [128, 9],
      [128, 21],
      [134, 15],
    ];

    guardSpots.forEach(([gx, gz]) => {
      this.spawnEnemy(false, gx, gz, 260);
    });
    this.spawnEnemy(true, 138, 15, BOSS_MAX_HP);

    this.callbacks.onBanner('FINAL WAR STARTED — HERO & G TIE ARMY MARCHING INTO SHADOW CITY!');
    return true;
  }

  private spawnEnemy(isBoss: boolean, x: number, z: number, maxHp: number) {
    const rig = buildDetailedHumanoid(this.city.mats, {
      archetype: isBoss ? 'rival_boss' : 'rival_guard',
      scale: isBoss ? 1.85 : 1.05,
    });
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = -Math.PI / 2;

    // Overhead Arcade HP Bar
    const barW = isBoss ? 2.6 : 1.4;
    const bgBar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.2, 0.08), this.city.mats.darkRoof);
    bgBar.position.set(0, 2.65, 0);
    const hpBarFill = new THREE.Mesh(
      new THREE.BoxGeometry(barW - 0.08, 0.14, 0.1),
      this.city.mats.saleCoral
    );
    hpBarFill.position.set(0, 2.65, 0);
    rig.root.add(bgBar, hpBarFill);

    this.city.scene.add(rig.root);
    this.enemies.push({
      id: this.nextId++,
      isBoss,
      rig,
      hp: maxHp,
      maxHp,
      hpBarFill,
      walkCycle: 0,
      attackCooldown: 0.5,
      speed: isBoss ? 2.8 : 3.6,
    });
  }

  private clearEnemies() {
    this.enemies.forEach((e) => this.city.scene.remove(e.rig.root));
    this.enemies.length = 0;
  }

  // ==================== DEFENDERS, POLICE CAR & ARMY SPAWNING ====================

  private ensurePoliceCarSpawned() {
    if (this.policeCar || !this.city.entities.get('z2_police_station')?.unlocked) return;

    const mats = this.city.mats;
    const car = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 4.3), mats.white);
    hull.position.y = 0.62;
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.35, 1.4), mats.get('polBlue', 0x1d4ed8));
    hood.position.set(0, 0.72, 1.35);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.65, 2.1), mats.glass);
    cabin.position.set(0, 1.28, -0.2);

    const sirenRed = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.22, 0.28),
      mats.get('carSirenR', 0xef4444, { emissive: 0xef4444 })
    );
    sirenRed.position.set(-0.38, 1.72, -0.1);
    const sirenBlue = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.22, 0.28),
      mats.get('carSirenB', 0x2563eb, { emissive: 0x2563eb })
    );
    sirenBlue.position.set(0.38, 1.72, -0.1);

    const sideSign = mats.createSignMesh('G TIE POLICE', 2.4, 0.45, '#1D4ED8', '#FFFFFF');
    sideSign.position.set(-1.1, 0.72, -0.1);
    sideSign.rotation.y = -Math.PI / 2;

    car.add(hull, hood, cabin, sirenRed, sirenBlue, sideSign);
    car.position.set(62, 0.1, 12.6);
    car.rotation.y = -Math.PI / 2;
    this.city.scene.add(car);

    this.policeCar = car;
    this.policeCarSirenRed = sirenRed;
    this.policeCarSirenBlue = sirenBlue;
  }

  private ensureDefendersSpawned() {
    const guardRoutes: Array<[[number, number], [number, number]]> = [
      [[-8, 8.8], [8, 8.8]],
      [[-14, -4.5], [14, -4.5]],
      [[-45, 22], [45, 22]],
      [[-24, 58], [24, 58]],
    ];

    for (let i = 0; i < Math.min(4, this.guardCountTarget); i++) {
      const key = `guard_${i}`;
      if (this.defenders.some((d) => d.key === key)) continue;
      const rig = buildDetailedHumanoid(this.city.mats, { archetype: 'guard', skinIndex: i + 1 });
      const [a, b] = guardRoutes[i % guardRoutes.length];
      rig.root.position.set(a[0], 0, a[1]);
      this.city.scene.add(rig.root);
      this.defenders.push({
        key,
        kind: 'guard',
        rig,
        patrolA: new THREE.Vector3(a[0], 0, a[1]),
        patrolB: new THREE.Vector3(b[0], 0, b[1]),
        goingToB: true,
        walkCycle: i,
        speed: 5.5,
        attackCooldown: 0,
      });
    }

    const policeRoutes: Array<[[number, number], [number, number]]> = [
      [[72, 9.2], [12, 9.2]],
      [[82, 20.5], [22, 20.5]],
      [[64, -8], [88, 15]],
    ];

    for (let i = 0; i < Math.min(3, this.policeCountTarget); i++) {
      const key = `police_${i}`;
      if (this.defenders.some((d) => d.key === key)) continue;
      const rig = buildDetailedHumanoid(this.city.mats, { archetype: 'police', skinIndex: i + 3 });
      const [a, b] = policeRoutes[i % policeRoutes.length];
      rig.root.position.set(a[0], 0, a[1]);
      this.city.scene.add(rig.root);
      this.defenders.push({
        key,
        kind: 'police',
        rig,
        patrolA: new THREE.Vector3(a[0], 0, a[1]),
        patrolB: new THREE.Vector3(b[0], 0, b[1]),
        goingToB: true,
        walkCycle: i * 1.4,
        speed: 6.4,
        attackCooldown: 0,
      });
    }
  }

  private ensureArmySpawned(weaponChanged: boolean) {
    const maxHp = 180 + this.armyArmorLevel * 90;

    if (weaponChanged) {
      this.soldiers.forEach((s) => {
        attachWeaponToRig(s.rig, this.armyWeaponTier, this.city.mats);
        s.maxHp = maxHp;
        s.hp = maxHp;
      });
    }

    while (this.soldiers.length < this.armySquadTarget) {
      const idx = this.soldiers.length;
      const rig = buildDetailedHumanoid(this.city.mats, {
        archetype: 'soldier',
        weaponTier: this.armyWeaponTier,
        skinIndex: idx + 2,
      });
      rig.root.position.set(70 + (idx % 4) * 2.2, 0, -10 + Math.floor(idx / 4) * 2.2);
      this.city.scene.add(rig.root);
      this.soldiers.push({
        index: idx,
        rig,
        hp: maxHp,
        maxHp,
        walkCycle: idx * 0.7,
        attackCooldown: 0,
        speed: 5.8,
      });
    }
  }

  // ==================== SHADOW CITY THIEF RAIDS ====================

  private pickRaidTarget(): { pos: THREE.Vector3; name: string } {
    const candidates: Array<{ id: string; pos: [number, number]; name: string }> = [
      { id: 'z1_serve_counter', pos: [0.5, 7.2], name: 'G Tie Tea Cart' },
      { id: 'z2_cafe_shell', pos: [-5.5, -8.5], name: 'G Tie Corner Cafe' },
      { id: 'z1_south_kiosk', pos: [0, 29.5], name: 'G Tie Chai Kiosk' },
      { id: 'biz_timber_furniture', pos: [-68, 39], name: 'G Tie Timber Mart' },
      { id: 'biz_restaurant_lodge', pos: [62, 39], name: 'G Tie Restaurant & Lodge' },
      { id: 'biz_city_hospital', pos: [-31, 76], name: 'G Tie City Hospital' },
      { id: 'biz_mega_mall', pos: [24.5, 76], name: 'G Tie Mega Mall' },
    ];

    const unlocked = candidates.filter((c) => this.city.entities.get(c.id)?.unlocked);
    const chosen = unlocked[Math.floor(Math.random() * unlocked.length)] ?? candidates[0];
    return { pos: new THREE.Vector3(chosen.pos[0], 0, chosen.pos[1]), name: chosen.name };
  }

  private spawnThief() {
    const target = this.pickRaidTarget();
    const rig = buildDetailedHumanoid(this.city.mats, { archetype: 'thief' });
    rig.root.position.set(99, 0, 15 + (Math.random() - 0.5) * 4);

    // Visible green stolen-cash sack on back (shown after robbing!)
    const cashBag = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.58, 0.36), this.city.mats.cashGreen);
    cashBag.position.set(0, 1.12, -0.34);
    cashBag.visible = false;
    rig.bodyGroup.add(cashBag);

    const tag = this.city.mats.createSignMesh('SHADOW THIEF!', 1.85, 0.48, '#991B1B', '#FEF08A');
    tag.position.set(0, 2.78, 0);
    rig.root.add(tag);

    this.city.scene.add(rig.root);
    this.thieves.push({
      id: this.nextId++,
      rig,
      cashBag,
      state: 'approaching',
      targetPos: target.pos,
      targetName: target.name,
      robTimer: 0,
      stolenCash: 0,
      hp: 45,
      walkCycle: 0,
      speed: 5.0,
    });

    this.callbacks.onBanner(`ALERT! SHADOW CITY THIEF HEADING TO ${target.name.toUpperCase()}!`);
  }

  private spawnHitSparks(origin: THREE.Vector3, colorHex = 0xfbbf24, count = 8) {
    const geo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const mat = this.city.mats.get(`spark_${colorHex}`, colorHex, { emissive: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin).add(new THREE.Vector3(0, 1.3, 0));
      this.city.scene.add(m);
      this.sparks.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 9,
          3.5 + Math.random() * 5,
          (Math.random() - 0.5) * 9
        ),
        life: 0.45 + Math.random() * 0.25,
      });
    }
  }

  private fireArcadeBolt(from: THREE.Vector3, to: THREE.Vector3, colorHex: number) {
    const bolt = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.72),
      this.city.mats.get(`bolt_${colorHex}`, colorHex, { emissive: colorHex })
    );
    const s = from.clone().add(new THREE.Vector3(0, 1.35, 0));
    const e = to.clone().add(new THREE.Vector3(0, 1.35, 0));
    bolt.position.copy(s);
    bolt.lookAt(e);
    this.city.scene.add(bolt);
    this.bolts.push({ mesh: bolt, start: s, end: e, t: 0 });
  }

  // ==================== MAIN UPDATE LOOP ====================

  public update(dt: number, heroPos: THREE.Vector3, playerCash: number) {
    const step = Math.min(dt, 0.05);
    this.elapsed += step;

    const wallProtected = this.city.isCityWallBuilt();
    const cafeUnlocked = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);

    // 1. Spawn Shadow City Thieves (only after Corner Cafe unlocked & before City Wall built or War won)
    if (cafeUnlocked && !wallProtected && this.warPhase === 'peace' && this.thieves.length === 0) {
      this.nextRaidTimer -= step;
      if (this.nextRaidTimer <= 0) {
        this.nextRaidTimer = 58 + Math.random() * 24;
        this.spawnThief();
      }
    }

    // 2. Update Police Patrol Car on Brew Street
    if (this.policeCar) {
      const targetThief = this.thieves[0];
      if (targetThief && Math.abs(targetThief.rig.root.position.z - 15) < 28) {
        const dx = targetThief.rig.root.position.x - this.policeCar.position.x;
        this.policeCarDir = dx >= 0 ? 1 : -1;
      }
      this.policeCar.position.x += this.policeCarDir * 10.5 * step;
      if (this.policeCar.position.x < -72) this.policeCarDir = 1;
      if (this.policeCar.position.x > 88) this.policeCarDir = -1;
      this.policeCar.rotation.y = this.policeCarDir > 0 ? Math.PI / 2 : -Math.PI / 2;

      const flash = Math.sin(this.elapsed * 16) > 0;
      if (this.policeCarSirenRed) this.policeCarSirenRed.visible = flash;
      if (this.policeCarSirenBlue) this.policeCarSirenBlue.visible = !flash;
    }

    // 3. Update Active Thieves
    this.updateThieves(step, heroPos, playerCash);

    // 4. Update Security Guards & Police Officers
    this.updateDefenders(step);

    // 5. Update Hero's Army Squad & Final Shadow City War
    this.updateArmyAndWar(step, heroPos);

    // 6. Update Arcade Hit-Sparks & Energy Bolts
    this.updateEffects(step);
  }

  private moveRigToward(
    rig: HumanoidRig,
    target: THREE.Vector3,
    speed: number,
    dt: number,
    walkCycle: number,
    stopDist = 0.45
  ): { arrived: boolean; walkCycle: number } {
    const dx = target.x - rig.root.position.x;
    const dz = target.z - rig.root.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= stopDist) {
      rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, 0, dt * 10);
      rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0, dt * 10);
      return { arrived: true, walkCycle };
    }

    const move = Math.min(dist, speed * dt);
    rig.root.position.x += (dx / dist) * move;
    rig.root.position.z += (dz / dist) * move;
    rig.root.rotation.y = Math.atan2(dx, dz);

    const nextCycle = walkCycle + dt * speed * 2.15;
    const swing = Math.sin(nextCycle) * 0.62;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.5;
    return { arrived: false, walkCycle: nextCycle };
  }

  private catchThief(index: number, caughtBy: string) {
    const t = this.thieves[index];
    if (!t) return;
    this.spawnHitSparks(t.rig.root.position, 0xfbbf24, 14);
    const bounty = 220 + (t.stolenCash > 0 ? Math.min(800, Math.round(t.stolenCash * 0.25)) : 120);
    this.callbacks.onRecoverCash(t.stolenCash, bounty, caughtBy);
    this.callbacks.onThiefCaught?.();
    this.callbacks.onCombatSpark?.(t.rig.root.position.clone(), `BUSTED! +$${bounty}`);

    this.city.scene.remove(t.rig.root);
    this.thieves.splice(index, 1);
  }

  private updateThieves(dt: number, heroPos: THREE.Vector3, playerCash: number) {
    const heroWeapon = ARMY_WEAPONS[this.armyWeaponTier];
    this.heroAttackCooldown = Math.max(0, this.heroAttackCooldown - dt);

    for (let i = this.thieves.length - 1; i >= 0; i--) {
      const t = this.thieves[i];
      const pos = t.rig.root.position;

      // Hero can intercept thief up close (or shoot with ranged weapon!)
      const heroDist = Math.hypot(heroPos.x - pos.x, heroPos.z - pos.z);
      if (heroDist < 2.3) {
        this.catchThief(i, 'Hero');
        continue;
      } else if (this.armyWeaponTier >= 3 && heroDist <= heroWeapon.range && this.heroAttackCooldown <= 0) {
        this.heroAttackCooldown = 0.55;
        this.fireArcadeBolt(heroPos, pos, 0x14b8a6);
        this.spawnHitSparks(pos, 0x38bdf8, 6);
        t.hp -= heroWeapon.damage;
        if (t.hp <= 0) {
          this.catchThief(i, 'Hero Blaster');
          continue;
        }
      }

      if (t.state === 'approaching') {
        const res = this.moveRigToward(t.rig, t.targetPos, t.speed, dt, t.walkCycle, 1.3);
        t.walkCycle = res.walkCycle;
        if (res.arrived) {
          t.state = 'robbing';
          t.robTimer = 2.4;
          t.rig.rightArm.rotation.x = -1.55; // Point cartoon blaster at counter
          this.callbacks.onBanner(`THIEF ROBBING ${t.targetName.toUpperCase()} — STOP HIM NOW!`);
        }
      } else if (t.state === 'robbing') {
        t.robTimer -= dt;
        t.rig.rightArm.rotation.x = -1.55 + Math.sin(this.elapsed * 12) * 0.1;
        if (t.robTimer <= 0) {
          // Steals 20% of current cash (capped reasonably so player never gets wiped to $0)
          const wanted = Math.max(25, Math.min(25000, Math.round(playerCash * 0.2)));
          const stolen = this.callbacks.onRobPlayerCash(wanted, t.targetName);
          t.stolenCash = stolen;
          t.cashBag.visible = true;
          t.rig.rightArm.rotation.x = -0.4;
          t.state = 'fleeing';
          t.speed = 5.4;
          this.callbacks.onBanner(
            `THIEF STOLE $${stolen.toLocaleString()}! CATCH HIM BEFORE SHADOW GATE!`
          );
        }
      } else {
        const res = this.moveRigToward(t.rig, SHADOW_GATE_POS, t.speed, dt, t.walkCycle, 1.4);
        t.walkCycle = res.walkCycle;
        if (res.arrived) {
          this.callbacks.onBanner('THIEF ESCAPED INTO SHADOW CITY! HIRE GUARDS / POLICE OR BUILD CITY WALL!');
          this.city.scene.remove(t.rig.root);
          this.thieves.splice(i, 1);
        }
      }
    }
  }

  private updateDefenders(dt: number) {
    const activeThief = this.thieves[0];

    for (const d of this.defenders) {
      d.attackCooldown = Math.max(0, d.attackCooldown - dt);

      if (activeThief) {
        const tPos = activeThief.rig.root.position;
        const dist = Math.hypot(tPos.x - d.rig.root.position.x, tPos.z - d.rig.root.position.z);
        const res = this.moveRigToward(d.rig, tPos, d.speed * 1.25, dt, d.walkCycle, 1.5);
        d.walkCycle = res.walkCycle;

        if (dist < 1.9) {
          this.catchThief(0, d.kind === 'police' ? 'G Tie Police' : 'G Tie Security');
          return;
        } else if (dist < 7.5 && d.attackCooldown <= 0) {
          d.attackCooldown = 0.7;
          this.fireArcadeBolt(d.rig.root.position, tPos, d.kind === 'police' ? 0x3b82f6 : 0x14b8a6);
          this.spawnHitSparks(tPos, 0x38bdf8, 5);
          activeThief.hp -= d.kind === 'police' ? 24 : 16;
          if (activeThief.hp <= 0) {
            this.catchThief(0, d.kind === 'police' ? 'G Tie Police' : 'G Tie Security');
            return;
          }
        }
      } else {
        const target = d.goingToB ? d.patrolB : d.patrolA;
        const res = this.moveRigToward(d.rig, target, d.speed * 0.65, dt, d.walkCycle, 0.6);
        d.walkCycle = res.walkCycle;
        if (res.arrived) d.goingToB = !d.goingToB;
      }
    }
  }

  private updateArmyAndWar(dt: number, heroPos: THREE.Vector3) {
    const weapon = ARMY_WEAPONS[this.armyWeaponTier];

    // ---- PEACE OR VICTORY MODE: Army escorts Hero or patrols near Army Barracks ----
    if (this.warPhase !== 'fighting') {
      const activeThief = this.thieves[0];
      this.soldiers.forEach((s, idx) => {
        s.attackCooldown = Math.max(0, s.attackCooldown - dt);
        if (activeThief) {
          const tPos = activeThief.rig.root.position;
          const dist = Math.hypot(tPos.x - s.rig.root.position.x, tPos.z - s.rig.root.position.z);
          const res = this.moveRigToward(s.rig, tPos, s.speed * 1.15, dt, s.walkCycle, 1.6);
          s.walkCycle = res.walkCycle;
          if (dist < 2.2) {
            this.catchThief(0, 'G Tie Army');
          }
          return;
        }

        // Neat escort formation behind Hero!
        const ringAngle = (idx / Math.max(1, this.soldiers.length)) * Math.PI * 1.35 + Math.PI * 0.32;
        const radius = 2.6 + Math.floor(idx / 6) * 1.6;
        const formTarget = new THREE.Vector3(
          THREE.MathUtils.clamp(heroPos.x + Math.cos(ringAngle) * radius, -92, this.city.isBorderGateOpen ? 152 : 92),
          0,
          THREE.MathUtils.clamp(heroPos.z + Math.sin(ringAngle) * radius, -168, 94)
        );
        const res = this.moveRigToward(s.rig, formTarget, s.speed, dt, s.walkCycle, 0.7);
        s.walkCycle = res.walkCycle;
      });
      return;
    }

    // ---- ACTIVE FINAL WAR IN SHADOW CITY! ----
    if (this.enemies.length === 0) {
      this.warPhase = 'victory';
      this.city.conquerRivalCity();
      this.callbacks.onWarVictory(FINAL_WAR_REWARD);
      return;
    }

    // Hero auto-attacks nearest enemy in range
    const heroNearest = this.findNearestEnemy(heroPos);
    if (heroNearest && this.heroAttackCooldown <= 0) {
      const hDist = heroPos.distanceTo(heroNearest.rig.root.position);
      if (hDist <= Math.max(4.5, weapon.range)) {
        this.heroAttackCooldown = 0.42;
        const dmg = Math.round(weapon.damage * 1.45);
        this.applyDamageToEnemy(heroNearest, dmg, heroPos, 0xfbbf24);
      }
    }

    // Army Soldiers automatically engage nearest Shadow Guards & Shadow Boss!
    for (const s of this.soldiers) {
      s.attackCooldown = Math.max(0, s.attackCooldown - dt);
      const target = this.findNearestEnemy(s.rig.root.position);
      if (!target) continue;

      const tPos = target.rig.root.position;
      const dist = s.rig.root.position.distanceTo(tPos);
      const stopDist = Math.max(2.2, weapon.range * 0.78);

      const res = this.moveRigToward(s.rig, tPos, s.speed, dt, s.walkCycle, stopDist);
      s.walkCycle = res.walkCycle;

      if (dist <= weapon.range + 0.8 && s.attackCooldown <= 0) {
        s.attackCooldown = this.armyWeaponTier >= 4 ? 0.45 : 0.65;
        s.rig.rightArm.rotation.x = -1.45;
        this.applyDamageToEnemy(target, weapon.damage, s.rig.root.position, 0x14b8a6);
      }
    }

    // Enemy Shadow Guards & Boss fight back with cartoon sparks
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      const targetPos =
        this.soldiers.length > 0
          ? this.soldiers[i % this.soldiers.length].rig.root.position
          : heroPos;

      const res = this.moveRigToward(e.rig, targetPos, e.speed, dt, e.walkCycle, e.isBoss ? 5.5 : 4.2);
      e.walkCycle = res.walkCycle;

      const dist = e.rig.root.position.distanceTo(targetPos);
      if (dist <= 9.0 && e.attackCooldown <= 0) {
        e.attackCooldown = e.isBoss ? 0.75 : 1.1;
        e.rig.rightArm.rotation.x = -1.45;
        this.fireArcadeBolt(e.rig.root.position, targetPos, 0xef4444);
        this.spawnHitSparks(targetPos, 0xf97316, 4);
      }
    }
  }

  private findNearestEnemy(from: THREE.Vector3): EnemyCombatant | null {
    let best: EnemyCombatant | null = null;
    let bestD = Infinity;
    for (const e of this.enemies) {
      const d = from.distanceTo(e.rig.root.position);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private applyDamageToEnemy(enemy: EnemyCombatant, dmg: number, fromPos: THREE.Vector3, colorHex: number) {
    if (this.armyWeaponTier >= 3) {
      this.fireArcadeBolt(fromPos, enemy.rig.root.position, colorHex);
    }
    this.spawnHitSparks(enemy.rig.root.position, colorHex, enemy.isBoss ? 8 : 5);
    enemy.hp = Math.max(0, enemy.hp - dmg);
    const pct = Math.max(0.01, enemy.hp / enemy.maxHp);
    enemy.hpBarFill.scale.x = pct;

    if (enemy.hp <= 0) {
      this.spawnHitSparks(enemy.rig.root.position, 0xfbbf24, enemy.isBoss ? 28 : 12);
      this.callbacks.onCombatSpark?.(
        enemy.rig.root.position.clone(),
        enemy.isBoss ? 'BOSS KO! $5B WON!' : 'KO!'
      );
      this.city.scene.remove(enemy.rig.root);
      const idx = this.enemies.indexOf(enemy);
      if (idx >= 0) this.enemies.splice(idx, 1);

      if (this.enemies.length === 0) {
        this.warPhase = 'victory';
        this.city.conquerRivalCity();
        this.callbacks.onWarVictory(FINAL_WAR_REWARD);
      }
    }
  }

  private updateEffects(dt: number) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.vel.y -= 18 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.mesh.rotation.x += dt * 10;
      sp.mesh.rotation.y += dt * 8;
      if (sp.life <= 0) {
        this.city.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt * 7.5;
      b.mesh.position.lerpVectors(b.start, b.end, Math.min(1, b.t));
      if (b.t >= 1) {
        this.city.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
      }
    }
  }

  public getSnapshot(): DefenseWarSnapshot {
    const boss = this.enemies.find((e) => e.isBoss);
    const activeThief = this.thieves[0];
    return {
      thiefActive: Boolean(activeThief),
      thiefStolenCash: activeThief?.stolenCash ?? 0,
      thiefTargetName: activeThief?.targetName ?? '',
      nextRaidSeconds: Math.max(0, Math.ceil(this.nextRaidTimer)),
      cityWallProtected: this.city.isCityWallBuilt(),
      policeCount: this.defenders.filter((d) => d.kind === 'police').length,
      guardCount: this.defenders.filter((d) => d.kind === 'guard').length,
      armyCount: this.soldiers.length,
      warPhase: this.warPhase,
      bossHp: boss ? Math.ceil(boss.hp) : 0,
      bossMaxHp: boss ? boss.maxHp : BOSS_MAX_HP,
      enemyGuardsLeft: this.enemies.filter((e) => !e.isBoss).length,
    };
  }

  public getMiniMapActors(): MiniMapActor[] {
    const out: MiniMapActor[] = [];
    this.defenders.forEach((d) => {
      out.push({ x: d.rig.root.position.x, z: d.rig.root.position.z, kind: d.kind });
    });
    this.soldiers.forEach((s) => {
      out.push({ x: s.rig.root.position.x, z: s.rig.root.position.z, kind: 'soldier' });
    });
    this.thieves.forEach((t) => {
      out.push({ x: t.rig.root.position.x, z: t.rig.root.position.z, kind: 'thief' });
    });
    this.enemies.forEach((e) => {
      out.push({ x: e.rig.root.position.x, z: e.rig.root.position.z, kind: e.isBoss ? 'boss' : 'thief' });
    });
    return out;
  }

  public reset() {
    this.thieves.forEach((t) => this.city.scene.remove(t.rig.root));
    this.thieves.length = 0;

    this.defenders.forEach((d) => this.city.scene.remove(d.rig.root));
    this.defenders.length = 0;

    this.soldiers.forEach((s) => this.city.scene.remove(s.rig.root));
    this.soldiers.length = 0;

    this.clearEnemies();

    if (this.policeCar) {
      this.city.scene.remove(this.policeCar);
      this.policeCar = null;
    }

    this.sparks.forEach((sp) => this.city.scene.remove(sp.mesh));
    this.sparks.length = 0;

    this.bolts.forEach((b) => this.city.scene.remove(b.mesh));
    this.bolts.length = 0;

    this.warPhase = 'peace';
    this.nextRaidTimer = 55;
    this.guardCountTarget = 0;
    this.policeCountTarget = 0;
    this.armySquadTarget = 0;
    this.armyWeaponTier = 0;
    this.armyArmorLevel = 0;
  }
}
