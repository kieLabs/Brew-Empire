import * as THREE from 'three';
import { AREA_STAFF_ROLES, CITY_PALETTE, ZoneId } from '@/data/cities/city1-brew-city';
import { NewBusinessProductId } from '@/data/businesses/four-new-businesses';
import { CityBuilder } from '@/engine/city/CityBuilder';
import { AISystem, CounterProductId, CounterZone } from '@/engine/ai/AISystem';
import { InteractiveBusinessEngine } from '@/engine/ai/InteractiveBusinessEngine';
import {
  computePlayerStats,
  DEFAULT_UPGRADES,
  UpgradeLevels,
} from '@/engine/save/SaveManager';
import { audio } from '@/engine/audio/AudioManager';
import { EffectsManager } from '@/engine/fx/EffectsManager';

export type BrewProductId = CounterProductId;

interface ProductSpec {
  id: BrewProductId;
  name: string;
  price: number;
}

const PRODUCTS: Record<BrewProductId, ProductSpec> = {
  hot_tea: { id: 'hot_tea', name: 'Classic Hot Tea', price: 5 },
  iced_tea: { id: 'iced_tea', name: 'Mint Iced Tea', price: 12 },
  pastry: { id: 'pastry', name: 'Cafe Burger', price: 24 },
};

interface StackedItem {
  kind: 'cafe' | 'biz';
  cafeProductId?: BrewProductId;
  businessId?: string;
  bizProductId?: NewBusinessProductId;
  name: string;
  price: number;
  stackHeight: number;
  mesh: THREE.Group;
  pop: number;
}

interface FlyingDrop {
  mesh: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
  targetKind: 'cafe' | 'biz';
  counter?: CounterZone;
  cafeProductId?: BrewProductId;
  businessId?: string;
  bizProductId?: NewBusinessProductId;
  price: number;
}

interface CashBill {
  mesh: THREE.Mesh;
  value: number;
  collecting: boolean;
}

export interface ActivePadProgress {
  id: string;
  label: string;
  paid: number;
  cost: number;
  remaining: number;
}

export interface NearbyStaffSite {
  entityId: string;
  label: string;
  zone: ZoneId;
}

export interface PlayerHudSnapshot {
  cash: number;
  stackCount: number;
  maxStack: number;
  cashMultiplier: number;
  scooterActive: boolean;
  hint: string;
  activePad: ActivePadProgress | null;
  nearbySite: NearbyStaffSite | null;
}

export interface PlayerCallbacks {
  onHudChange: (snapshot: PlayerHudSnapshot) => void;
  onBanner: (text: string) => void;
  onEntityUnlocked: (entityId: string) => void;
  onCashEarned?: (amount: number) => void;
}

export class PlayerController {
  public readonly root = new THREE.Group();
  public cash = 40;
  public maxStack = 5;
  public moveSpeed = 5.2;
  public brewInterval = 0.48;
  public cashMultiplier = 1.0;
  public fameMultiplier = 1.0;
  public managedBasePassivePerSec = 0;
  public scooterActive = false;

  private readonly city: CityBuilder;
  private readonly callbacks: PlayerCallbacks;
  private ai?: AISystem;
  private biz?: InteractiveBusinessEngine;
  private effects?: EffectsManager;

  private readonly leftLeg: THREE.Mesh;
  private readonly rightLeg: THREE.Mesh;
  private readonly leftArm: THREE.Mesh;
  private readonly rightArm: THREE.Mesh;
  private readonly bodyGroup = new THREE.Group();
  private readonly stackAnchor = new THREE.Group();
  private readonly scooterMesh = new THREE.Group();
  private readonly guideArrow = new THREE.Group();

  private readonly velocity = new THREE.Vector3();
  private readonly prevVelocity = new THREE.Vector3();
  private readonly sway = new THREE.Vector2(0, 0);
  private readonly swayVel = new THREE.Vector2(0, 0);
  private walkCycle = 0;

  private readonly stack: StackedItem[] = [];
  private readonly flyingDrops: FlyingDrop[] = [];
  private readonly cashBills: CashBill[] = [];
  private readonly padPaid = new Map<string, number>();
  private readonly zoneRings: THREE.Mesh[] = [];

  private brewTimer = 0;
  private depositTimer = 0;
  private serveTimer = 0;
  private passiveTimer = 0;
  private siteCheckTimer = 0;
  private activePad: ActivePadProgress | null = null;
  private nearbySite: NearbyStaffSite | null = null;
  private lastPadHash = '';
  private lastSiteId = '';
  private lastHint = 'Drag anywhere on screen to brew Tea & stock the Counter!';
  private readonly tmpVec = new THREE.Vector3();

  constructor(city: CityBuilder, callbacks: PlayerCallbacks) {
    this.city = city;
    this.callbacks = callbacks;

    this.root.position.set(0, 0, 3.6);

    const { leftLeg, rightLeg, leftArm, rightArm } = this.buildBaristaMesh();
    this.leftLeg = leftLeg;
    this.rightLeg = rightLeg;
    this.leftArm = leftArm;
    this.rightArm = rightArm;

    this.buildScooterMesh();
    this.city.scene.add(this.root);
    this.buildGuideArrow();
    this.buildInteractionRings();
    this.emitHud();
  }

  public attachAI(ai: AISystem) {
    this.ai = ai;
  }

  public attachBusinesses(biz: InteractiveBusinessEngine) {
    this.biz = biz;
  }

  public attachEffects(effects: EffectsManager) {
    this.effects = effects;
  }

  public teleportTo(x: number, z: number) {
    this.root.position.set(
      THREE.MathUtils.clamp(x, -90, 90),
      0,
      THREE.MathUtils.clamp(z, -170, 95)
    );
    this.velocity.set(0, 0, 0);
    this.prevVelocity.set(0, 0, 0);
    this.sway.set(0, 0);
    this.swayVel.set(0, 0);
  }

  public setFameMultiplier(mult: number) {
    this.fameMultiplier = Math.max(1, mult);
    this.emitHud();
  }

  public setManagedIncomePerSec(perSec: number) {
    this.managedBasePassivePerSec = Math.max(0, perSec);
  }

  public setScooterActive(active: boolean) {
    this.scooterActive = active;
    this.scooterMesh.visible = active;
    this.bodyGroup.position.y = active ? 0.42 : 0;
    this.leftLeg.position.y = active ? 0.68 : 0.48;
    this.rightLeg.position.y = active ? 0.68 : 0.48;
    this.emitHud();
  }

  public getEffectiveCashMultiplier(): number {
    return this.cashMultiplier * this.fameMultiplier * (this.effects?.getCashEventMultiplier() ?? 1);
  }

  public applyUpgradeLevels(levels: UpgradeLevels) {
    const computed = computePlayerStats(levels);
    this.moveSpeed = computed.moveSpeed;
    this.maxStack = computed.maxStack;
    this.brewInterval = computed.brewInterval;
    this.cashMultiplier = computed.cashMultiplier;
    this.emitHud();
  }

  public getPadPaidRecord(): Record<string, number> {
    const out: Record<string, number> = {};
    this.padPaid.forEach((v, k) => {
      if (v > 0) out[k] = Math.floor(v);
    });
    return out;
  }

  public getPaidForEntity(id: string): number {
    return this.padPaid.get(id) ?? 0;
  }

  public restoreProgress(cash: number, padPaid: Record<string, number>, upgrades: UpgradeLevels) {
    this.cash = Math.max(0, Math.floor(cash));
    this.padPaid.clear();
    Object.entries(padPaid).forEach(([k, v]) => {
      if (v > 0) {
        const cleanVal = Math.floor(v);
        this.padPaid.set(k, cleanVal);
        this.city.updatePadProgress(k, cleanVal);
      }
    });
    this.applyUpgradeLevels(upgrades);
  }

  public isNearHQOffice(): boolean {
    const hqUnlocked = Boolean(this.city.entities.get('z3_hq_office')?.unlocked);
    const towerUnlocked = Boolean(this.city.entities.get('z6_brew_tower_hq')?.unlocked);
    if (hqUnlocked && Math.hypot(this.root.position.x - -38.5, this.root.position.z - -6.5) < 4.5) return true;
    if (towerUnlocked && Math.hypot(this.root.position.x - 0, this.root.position.z - -145) < 4.5) return true;
    return false;
  }

  public spendCash(amount: number): boolean {
    if (this.cash < amount) return false;
    this.cash -= amount;
    this.emitHud();
    return true;
  }

  private buildBaristaMesh() {
    const mats = this.city.mats;
    const skinMat = mats.get('baristaSkin', 0xfdba74);
    const pantsMat = mats.get('baristaPants', 0x1e293b);

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.72, 16), mats.shadowBlob);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.16;
    this.root.add(shadow);

    const legGeo = new THREE.BoxGeometry(0.26, 0.65, 0.26);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.18, 0.48, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.18, 0.48, 0);
    this.root.add(leftLeg, rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.82, 0.42), mats.warmCream);
    torso.position.y = 1.15;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.08), mats.brewGreen);
    apron.position.set(0, 1.08, 0.22);
    this.bodyGroup.add(torso, apron);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), skinMat);
    head.position.y = 1.88;
    const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.6), mats.brewGreen);
    capTop.position.y = 2.18;
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.07, 0.28), mats.amberGold);
    capBrim.position.set(0, 2.1, 0.36);

    const eyeGeo = new THREE.BoxGeometry(0.08, 0.08, 0.05);
    const leftEye = new THREE.Mesh(eyeGeo, mats.darkRoof);
    leftEye.position.set(-0.13, 1.9, 0.28);
    const rightEye = new THREE.Mesh(eyeGeo, mats.darkRoof);
    rightEye.position.set(0.13, 1.9, 0.28);
    this.bodyGroup.add(head, capTop, capBrim, leftEye, rightEye);

    const armGeo = new THREE.BoxGeometry(0.22, 0.62, 0.22);
    const leftArm = new THREE.Mesh(armGeo, mats.warmCream);
    leftArm.position.set(-0.48, 1.18, 0.12);
    const rightArm = new THREE.Mesh(armGeo, mats.warmCream);
    rightArm.position.set(0.48, 1.18, 0.12);
    this.bodyGroup.add(leftArm, rightArm);

    this.stackAnchor.position.set(0, 1.12, 0.62);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.06, 12), mats.darkRoof);
    tray.position.y = -0.05;
    this.stackAnchor.add(tray);
    this.bodyGroup.add(this.stackAnchor);

    this.root.add(this.bodyGroup);

    return { leftLeg, rightLeg, leftArm, rightArm };
  }

  private buildScooterMesh() {
    const mats = this.city.mats;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 1.85), mats.amberGold);
    deck.position.set(0, 0.45, 0);

    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), mats.brewGreen);
    stem.position.set(0, 0.98, 0.72);
    stem.rotation.x = -0.18;

    const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.1), mats.darkRoof);
    handleBar.position.set(0, 1.42, 0.64);

    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mats.goldBright);
    headlight.position.set(0, 1.2, 0.82);

    const rearBox = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.55), mats.brewGreen);
    rearBox.position.set(0, 0.82, -0.68);

    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10);
    const frontW = new THREE.Mesh(wheelGeo, mats.darkRoof);
    frontW.rotation.z = Math.PI / 2;
    frontW.position.set(0, 0.28, 0.75);
    const backW = new THREE.Mesh(wheelGeo, mats.darkRoof);
    backW.rotation.z = Math.PI / 2;
    backW.position.set(0, 0.28, -0.72);

    this.scooterMesh.add(deck, stem, handleBar, headlight, rearBox, frontW, backW);
    this.scooterMesh.visible = false;
    this.root.add(this.scooterMesh);
  }

  private buildGuideArrow() {
    const mats = this.city.mats;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.72), mats.goldBright);
    shaft.position.set(0, 0, 1.35);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.62, 6), mats.goldBright);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, 0, 1.92);

    this.guideArrow.add(shaft, tip);
    this.guideArrow.position.y = 0.35;
    this.city.scene.add(this.guideArrow);
  }

  private updateGuideArrow() {
    const goal = this.city.getNextBuyableEntity();
    if (!goal) {
      this.guideArrow.visible = false;
      return;
    }

    const dx = goal.padWorldPos.x - this.root.position.x;
    const dz = goal.padWorldPos.z - this.root.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 2.6) {
      this.guideArrow.visible = false;
      return;
    }

    this.guideArrow.visible = true;
    const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.12;
    this.guideArrow.position.set(this.root.position.x, 0.34, this.root.position.z);
    this.guideArrow.rotation.y = Math.atan2(dx, dz);
    this.guideArrow.scale.set(pulse, 1, pulse);
  }

  private buildInteractionRings() {
    const ringGeo = new THREE.RingGeometry(1.15, 1.45, 24);
    const specs: Array<{ x: number; z: number; color: number }> = [
      { x: -4.0, z: 3.9, color: CITY_PALETTE.amberGold },
      { x: 0.0, z: 4.5, color: CITY_PALETTE.brewGreen },
      { x: 3.8, z: 5.5, color: CITY_PALETTE.cashGreen },
    ];

    specs.forEach((s, idx) => {
      const mat = this.city.mats.get(`ring_${idx}`, s.color, { transparent: true, opacity: 0.85 });
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(s.x, 0.17, s.z);
      this.city.scene.add(ring);
      this.zoneRings.push(ring);
    });
  }

  private createCafeProductMesh(product: ProductSpec): THREE.Group {
    if (this.ai) return this.ai.createProductProp(product.id);
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 8), this.city.mats.warmCream);
    m.position.y = 0.15;
    g.add(m);
    return g;
  }

  private addCafeItemToStack(product: ProductSpec) {
    if (this.stack.length >= this.maxStack) return;
    const mesh = this.createCafeProductMesh(product);
    mesh.scale.set(0.1, 0.1, 0.1);
    this.stackAnchor.add(mesh);
    this.stack.push({
      kind: 'cafe',
      cafeProductId: product.id,
      name: product.name,
      price: product.price,
      stackHeight: 0.33,
      mesh,
      pop: 0.01,
    });

    audio.playBrewPop(this.stack.length);
    this.setHint(
      this.stack.length === this.maxStack
        ? 'Tray full! Stack items onto the Serving Counter.'
        : `Carrying ${this.stack.length}/${this.maxStack} ${product.name} — stock the Counter!`
    );
    this.emitHud();
  }

  private addBizItemToStack(
    businessId: string,
    productId: NewBusinessProductId,
    name: string,
    price: number,
    stackHeight: number
  ) {
    if (!this.biz || this.stack.length >= this.maxStack) return;
    const mesh = this.biz.createProductProp(productId);
    mesh.scale.set(0.1, 0.1, 0.1);
    this.stackAnchor.add(mesh);
    this.stack.push({
      kind: 'biz',
      businessId,
      bizProductId: productId,
      name,
      price,
      stackHeight,
      mesh,
      pop: 0.01,
    });

    audio.playBrewPop(this.stack.length);
    this.setHint(
      this.stack.length === this.maxStack
        ? `Tray full! Carry ${name} to the Display Counter.`
        : `Carrying ${this.stack.length}/${this.maxStack} ${name} — place on Counter!`
    );
    this.emitHud();
  }

  private dropMatchingCafeItemOntoCounter(counter: CounterZone) {
    if (!this.ai || this.stack.length === 0) return;

    // Find top-most cafe item in hand that fits on this counter
    let matchIdx = -1;
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const it = this.stack[i];
      if (it.kind === 'cafe' && it.cafeProductId && this.ai.hasCounterSpace(counter, it.cafeProductId)) {
        matchIdx = i;
        break;
      }
    }
    if (matchIdx === -1) return;

    const [item] = this.stack.splice(matchIdx, 1);
    const prodId = item.cafeProductId!;
    audio.playServeSwoosh();

    const startWorld = new THREE.Vector3();
    item.mesh.getWorldPosition(startWorld);
    this.stackAnchor.remove(item.mesh);

    item.mesh.position.copy(startWorld);
    item.mesh.rotation.set(0, 0, 0);
    item.mesh.scale.set(1, 1, 1);
    this.city.scene.add(item.mesh);

    this.flyingDrops.push({
      mesh: item.mesh,
      start: startWorld,
      end: this.ai.getNextCounterDropPos(counter, prodId),
      t: 0,
      targetKind: 'cafe',
      counter,
      cafeProductId: prodId,
      price: item.price,
    });

    if (this.stack.length === 0) {
      this.setHint('Items stacked on counter! Serve customers or grab Cash.');
    }
    this.emitHud();
  }

  private dropMatchingBizItemOntoCounter(businessId: string) {
    if (!this.biz || this.stack.length === 0) return;

    let matchIdx = -1;
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const it = this.stack[i];
      if (
        it.kind === 'biz' &&
        it.businessId === businessId &&
        it.bizProductId &&
        this.biz.hasCounterSpace(businessId, it.bizProductId)
      ) {
        matchIdx = i;
        break;
      }
    }
    if (matchIdx === -1) return;

    const [item] = this.stack.splice(matchIdx, 1);
    const prodId = item.bizProductId!;
    audio.playServeSwoosh();

    const startWorld = new THREE.Vector3();
    item.mesh.getWorldPosition(startWorld);
    this.stackAnchor.remove(item.mesh);

    item.mesh.position.copy(startWorld);
    item.mesh.rotation.set(0, 0, 0);
    item.mesh.scale.set(1, 1, 1);
    this.city.scene.add(item.mesh);

    this.flyingDrops.push({
      mesh: item.mesh,
      start: startWorld,
      end: this.biz.getNextCounterDropPos(businessId, prodId),
      t: 0,
      targetKind: 'biz',
      businessId,
      bizProductId: prodId,
      price: item.price,
    });

    if (this.stack.length === 0) {
      this.setHint('Stocked on counter! Serve customers or collect Cash.');
    }
    this.emitHud();
  }

  public spawnCashBill(dropOrigin: THREE.Vector3, value: number) {
    const idx = this.cashBills.length;
    const col = idx % 3;
    const row = Math.floor(idx / 3) % 3;
    const layer = Math.floor(idx / 9) % 10;

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.28), this.city.mats.cashGreen);
    mesh.position.set(
      dropOrigin.x + (col - 1) * 0.58,
      0.28 + layer * 0.13,
      dropOrigin.z + (row - 1) * 0.36
    );
    this.city.scene.add(mesh);
    this.cashBills.push({ mesh, value, collecting: false });
  }

  public update(dt: number, inputX: number, inputZ: number) {
    const step = Math.min(dt, 0.05);

    const mag = Math.hypot(inputX, inputZ);
    const normX = mag > 1 ? inputX / mag : inputX;
    const normZ = mag > 1 ? inputZ / mag : inputZ;

    const effectiveSpeed = this.scooterActive ? this.moveSpeed * 1.55 : this.moveSpeed;

    this.prevVelocity.copy(this.velocity);
    const targetVx = normX * effectiveSpeed;
    const targetVz = normZ * effectiveSpeed;
    const accelRate = mag > 0.02 ? (this.scooterActive ? 8.5 : 12.0) : 15.0;
    const smooth = 1 - Math.exp(-accelRate * step);

    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, targetVx, smooth);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, targetVz, smooth);

    if (mag < 0.01 && Math.hypot(this.velocity.x, this.velocity.z) < 0.06) {
      this.velocity.set(0, 0, 0);
    }

    // Expanded bounds covering North Waterfront (-170) to South Hospital/Mega Mall (+95)
    this.root.position.x = THREE.MathUtils.clamp(this.root.position.x + this.velocity.x * step, -90, 90);
    this.root.position.z = THREE.MathUtils.clamp(this.root.position.z + this.velocity.z * step, -170, 95);
    this.resolveSolidCollisions();

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.2) {
      const targetAngle = Math.atan2(this.velocity.x, this.velocity.z);
      let diff = targetAngle - this.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.root.rotation.y += diff * Math.min(1, step * (this.scooterActive ? 10 : 13));

      if (this.scooterActive) {
        this.leftLeg.rotation.x = 0.2;
        this.rightLeg.rotation.x = 0.2;
        this.scooterMesh.rotation.z = THREE.MathUtils.lerp(this.scooterMesh.rotation.z, -diff * 0.22, step * 9);
      } else {
        this.walkCycle += step * speed * 2.15;
        const swing = Math.sin(this.walkCycle) * 0.62;
        this.leftLeg.rotation.x = swing;
        this.rightLeg.rotation.x = -swing;
        this.bodyGroup.position.y = Math.abs(Math.cos(this.walkCycle)) * 0.065;
      }
    } else {
      this.leftLeg.rotation.x = THREE.MathUtils.lerp(this.leftLeg.rotation.x, 0, step * 10);
      this.rightLeg.rotation.x = THREE.MathUtils.lerp(this.rightLeg.rotation.x, 0, step * 10);
      this.scooterMesh.rotation.z = THREE.MathUtils.lerp(this.scooterMesh.rotation.z, 0, step * 10);
      this.bodyGroup.position.y = THREE.MathUtils.lerp(
        this.bodyGroup.position.y,
        this.scooterActive ? 0.42 : 0,
        step * 10
      );
    }

    const armLift =
      this.stack.length > 0
        ? -1.15
        : this.scooterActive
          ? -0.85
          : Math.sin(this.walkCycle) * (speed > 0.2 ? 0.42 : 0);
    this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, armLift, step * 12);
    this.rightArm.rotation.x = THREE.MathUtils.lerp(
      this.rightArm.rotation.x,
      this.stack.length > 0 || this.scooterActive ? armLift : -armLift,
      step * 12
    );

    this.updateStackWobble(step);
    this.updateGuideArrow();
    this.handleStations(step);
    this.updateFlyingDrops(step);
    this.updateCashMagnet(step);
    this.handleUnlockPads(step);
    this.handleNearbyStaffSite(step);
    this.handlePassiveIncome(step);

    const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.07;
    this.zoneRings.forEach((r) => r.scale.set(pulse, pulse, 1));
  }

  private resolveSolidCollisions() {
    const px = this.root.position.x;
    const pz = this.root.position.z;
    const radius = this.scooterActive ? 0.72 : 0.55;
    const boxes = this.city.getSolidColliders();

    for (const box of boxes) {
      const closestX = THREE.MathUtils.clamp(px, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(pz, box.minZ, box.maxZ);
      const dx = this.root.position.x - closestX;
      const dz = this.root.position.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        this.root.position.x += (dx / dist) * push;
        this.root.position.z += (dz / dist) * push;
      }
    }
  }

  private updateStackWobble(dt: number) {
    const accX = (this.velocity.x - this.prevVelocity.x) / Math.max(dt, 0.008);
    const accZ = (this.velocity.z - this.prevVelocity.z) / Math.max(dt, 0.008);

    const cosY = Math.cos(-this.root.rotation.y);
    const sinY = Math.sin(-this.root.rotation.y);
    const localAccX = accX * cosY - accZ * sinY;
    const localAccZ = accX * sinY + accZ * cosY;

    const stiffness = 62;
    const damping = 7.8;
    const forceX = -localAccX * 0.028 - this.sway.x * stiffness - this.swayVel.x * damping;
    const forceZ = -localAccZ * 0.028 - this.sway.y * stiffness - this.swayVel.y * damping;

    this.swayVel.x += forceX * dt;
    this.swayVel.y += forceZ * dt;
    this.sway.x = THREE.MathUtils.clamp(this.sway.x + this.swayVel.x * dt, -1.4, 1.4);
    this.sway.y = THREE.MathUtils.clamp(this.sway.y + this.swayVel.y * dt, -1.4, 1.4);

    const walkBob =
      this.scooterActive
        ? 0
        : Math.sin(this.walkCycle) * Math.min(1, Math.hypot(this.velocity.x, this.velocity.z) / this.moveSpeed);

    let yAcc = 0;
    this.stack.forEach((item, i) => {
      if (item.pop < 1) {
        item.pop = Math.min(1, item.pop + dt * 6);
        const s = item.pop < 0.7 ? (item.pop / 0.7) * 1.15 : 1.15 - ((item.pop - 0.7) / 0.3) * 0.15;
        item.mesh.scale.set(s, s, s);
      }

      const curve = Math.pow(Math.min(i, 12), 1.22);
      item.mesh.position.set(
        this.sway.x * curve * 0.04 + walkBob * Math.min(i, 10) * 0.01,
        yAcc,
        this.sway.y * curve * 0.04
      );
      item.mesh.rotation.z = -this.sway.x * Math.min(i, 10) * 0.038;
      item.mesh.rotation.x = this.sway.y * Math.min(i, 10) * 0.038;
      yAcc += item.stackHeight;
    });
  }

  private handleStations(dt: number) {
    const px = this.root.position.x;
    const pz = this.root.position.z;

    // 1. Cafe & Tea Cart Pickup Stations
    let activeBrewProduct: BrewProductId | null = null;
    if (Math.hypot(px - -4.0, pz - 3.9) < 2.2 || Math.hypot(px - -4.0, pz - 2.0) < 2.8) {
      activeBrewProduct = 'hot_tea';
    } else if (
      this.city.entities.get('z2_iced_tea_bar')?.unlocked &&
      Math.hypot(px - -12, pz - -14) < 3.0
    ) {
      activeBrewProduct = 'iced_tea';
    } else if (
      this.city.entities.get('z2_pastry_oven')?.unlocked &&
      Math.hypot(px - -12, pz - -22) < 3.0
    ) {
      activeBrewProduct = 'pastry';
    }

    // 2. New 4 Interactive Businesses Pickup Stations (Timber, Lodge, Hospital, Mega Mall)
    const bizPickup = !activeBrewProduct ? this.biz?.findNearbyPickupStation(px, pz) ?? null : null;

    if ((activeBrewProduct || bizPickup) && this.stack.length < this.maxStack) {
      this.brewTimer += dt;
      if (this.brewTimer >= this.brewInterval) {
        this.brewTimer = 0;
        if (activeBrewProduct) {
          this.addCafeItemToStack(PRODUCTS[activeBrewProduct]);
        } else if (bizPickup) {
          this.addBizItemToStack(
            bizPickup.businessId,
            bizPickup.station.productId,
            bizPickup.station.name,
            bizPickup.station.price,
            bizPickup.station.stackHeight
          );
        }
      }
    } else {
      this.brewTimer = Math.min(this.brewTimer, this.brewInterval * 0.4);
    }

    // 3. Cafe Serving Counters (Zone 1 & Zone 2)
    const atZ1Counter = Math.hypot(px - 0, pz - 4.5) < 2.3;
    const atZ2Counter =
      Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked) &&
      Math.hypot(px - -5.5, pz - -11.0) < 3.6;

    // 4. New 4 Businesses Serving Counters
    const nearbyBizCounter = !atZ1Counter && !atZ2Counter ? this.biz?.findNearbyCounter(px, pz) ?? null : null;

    if (atZ1Counter || atZ2Counter) {
      const counter: CounterZone = atZ2Counter ? 'z2' : 'z1';

      if (this.stack.length > 0 && this.ai) {
        this.depositTimer += dt;
        if (this.depositTimer >= 0.16) {
          this.depositTimer = 0;
          this.dropMatchingCafeItemOntoCounter(counter);
        }
      } else {
        this.depositTimer = 0;
      }

      if (this.ai && this.ai.getCounterStockCount(counter) > 0) {
        this.serveTimer += dt;
        if (this.serveTimer >= 0.28) {
          this.serveTimer = 0;
          const served = this.ai.serveFromCounterStock(counter);
          if (served) {
            audio.playServeSwoosh();
            const boostedPayout = Math.max(1, Math.round(served.payout * this.getEffectiveCashMultiplier()));
            this.spawnCashBill(served.cashPos, boostedPayout);
            if (served.isVip) {
              this.effects?.spawnTextPopup(
                served.targetPos.clone().add(new THREE.Vector3(0, 1.5, 0)),
                'VIP 2.5X!',
                '#FEF08A',
                '#92400E',
                1.2
              );
            }
          }
        }
      }
    } else if (nearbyBizCounter && this.biz) {
      if (this.stack.length > 0) {
        this.depositTimer += dt;
        if (this.depositTimer >= 0.16) {
          this.depositTimer = 0;
          this.dropMatchingBizItemOntoCounter(nearbyBizCounter.id);
        }
      } else {
        this.depositTimer = 0;
      }

      if (this.biz.getCounterStockCount(nearbyBizCounter.id) > 0) {
        this.serveTimer += dt;
        if (this.serveTimer >= 0.28) {
          this.serveTimer = 0;
          const served = this.biz.serveFromCounterStock(nearbyBizCounter.id);
          if (served) {
            audio.playServeSwoosh();
            const boostedPayout = Math.max(1, Math.round(served.payout * this.getEffectiveCashMultiplier()));
            this.spawnCashBill(served.cashPos, boostedPayout);
            if (served.isVip) {
              this.effects?.spawnTextPopup(
                served.targetPos.clone().add(new THREE.Vector3(0, 1.5, 0)),
                'VIP 2.5X!',
                '#FEF08A',
                '#92400E',
                1.2
              );
            }
          }
        }
      }
    } else {
      this.depositTimer = 0;
      this.serveTimer = 0;
    }

    // 5. Table Cleaning & Trash Bin
    if (this.ai && this.ai.tryCleanNearbyTable(this.root.position, dt)) {
      audio.playCleanPop();
      this.effects?.spawnTextPopup(
        new THREE.Vector3(this.root.position.x, 2.8, this.root.position.z),
        'CLEAN +TIP!',
        '#7DD3FC',
        '#0C4A6E',
        0.95
      );
      this.setHint('Table cleaned! New customers can sit now.');
      this.emitHud();
    }

    if (Math.hypot(px - -7.0, pz - 2.0) < 1.5 && this.stack.length > 0) {
      const removed = this.stack.pop();
      if (removed) {
        this.stackAnchor.remove(removed.mesh);
        this.emitHud();
      }
    }
  }

  private updateFlyingDrops(dt: number) {
    for (let i = this.flyingDrops.length - 1; i >= 0; i--) {
      const fd = this.flyingDrops[i];
      fd.t += dt * 5.0;
      const p = Math.min(1, fd.t);
      fd.mesh.position.lerpVectors(fd.start, fd.end, p);
      fd.mesh.position.y += Math.sin(p * Math.PI) * 0.9;

      if (fd.t >= 1) {
        this.city.scene.remove(fd.mesh);
        if (fd.targetKind === 'cafe' && fd.counter && fd.cafeProductId) {
          this.ai?.placeItemOnCounter(fd.counter, fd.cafeProductId, fd.price);
        } else if (fd.targetKind === 'biz' && fd.businessId && fd.bizProductId) {
          this.biz?.placeItemOnCounter(fd.businessId, fd.bizProductId);
        }
        this.flyingDrops.splice(i, 1);
      }
    }
  }

  private updateCashMagnet(dt: number) {
    let collectedSum = 0;
    const playerPos = this.root.position;
    const magnetRange = this.scooterActive ? 3.5 : 2.6;

    for (let i = this.cashBills.length - 1; i >= 0; i--) {
      const bill = this.cashBills[i];
      const dist = Math.hypot(playerPos.x - bill.mesh.position.x, playerPos.z - bill.mesh.position.z);

      if (dist < magnetRange) bill.collecting = true;

      if (bill.collecting) {
        this.tmpVec.set(playerPos.x, 1.1, playerPos.z);
        bill.mesh.position.lerp(this.tmpVec, Math.min(1, dt * 15));
        bill.mesh.scale.multiplyScalar(0.92);

        if (bill.mesh.position.distanceTo(this.tmpVec) < 0.45) {
          this.cash += bill.value;
          collectedSum += bill.value;
          this.city.scene.remove(bill.mesh);
          this.cashBills.splice(i, 1);
          audio.playCashChime();
        }
      }
    }

    if (collectedSum > 0) {
      this.callbacks.onCashEarned?.(collectedSum);
      this.effects?.spawnCashPopup(
        new THREE.Vector3(playerPos.x, 2.7, playerPos.z),
        collectedSum,
        collectedSum >= 25
      );
      this.setHint('Follow the golden arrow to expand Brew City!');
      this.emitHud();
    }
  }

  private handleNearbyStaffSite(dt: number) {
    this.siteCheckTimer += dt;
    if (this.siteCheckTimer < 0.2) return;
    this.siteCheckTimer = 0;

    let found: NearbyStaffSite | null = null;
    let bestDist = Infinity;

    for (const ent of this.city.entities.values()) {
      if (!ent.unlocked) continue;
      const hasStaffRoles = AREA_STAFF_ROLES.some((r) => r.entityId === ent.id);
      if (!hasStaffRoles) continue;

      const [ex, , ez] = ent.config.position;
      const reach = Math.max(ent.config.size[0], ent.config.size[2]) * 0.55 + 3.5;
      const dist = Math.hypot(this.root.position.x - ex, this.root.position.z - ez);

      if (dist < reach && dist < bestDist) {
        bestDist = dist;
        found = { entityId: ent.id, label: ent.config.label, zone: ent.config.zone };
      }
    }

    const nextId = found ? found.entityId : '';
    if (nextId !== this.lastSiteId) {
      this.lastSiteId = nextId;
      this.nearbySite = found;
      this.emitHud();
    }
  }

  private handleUnlockPads(dt: number) {
    let nearestPad: ActivePadProgress | null = null;
    let nearestDist = 3.0;

    for (const ent of this.city.entities.values()) {
      if (ent.unlocked || !ent.padGroup || ent.config.cost <= 0) continue;

      ent.padGroup.getWorldPosition(this.tmpVec);
      const dist = Math.hypot(this.root.position.x - this.tmpVec.x, this.root.position.z - this.tmpVec.z);

      if (dist < nearestDist) {
        nearestDist = dist;
        let paid = this.padPaid.get(ent.id) ?? 0;

        if (dist < 2.3 && this.cash > 0) {
          const remaining = ent.config.cost - paid;
          const rate = Math.max(35, ent.config.cost * 0.8);
          const payNow = Math.min(this.cash, remaining, Math.ceil(rate * dt));

          if (payNow > 0) {
            this.cash -= payNow;
            paid += payNow;
            this.padPaid.set(ent.id, paid);
            this.city.updatePadProgress(ent.id, paid);

            if (paid >= ent.config.cost) {
              this.city.unlockEntity(ent.id);
              this.padPaid.delete(ent.id);
              audio.playUnlockFanfare(ent.config.zone >= 5);

              if (ent.id === 'z6_brew_tower_hq') {
                this.effects?.startFireworksShow(12, new THREE.Vector3(0, 0, -152));
                this.callbacks.onBanner('YOU OWN THE CITY — WELCOME TO BREW CITY!');
              } else {
                if (ent.config.zone >= 5) {
                  this.effects?.launchFireworkAt(ent.root.position);
                }
                this.callbacks.onBanner(`BUILT: ${ent.config.label.toUpperCase()} — HIRE STAFF FOR FULL PROFIT!`);
              }

              this.callbacks.onEntityUnlocked(ent.id);
              this.setHint(`${ent.config.label} unlocked! Walk inside to serve or hire staff.`);
              nearestPad = null;
              this.emitHud();
              continue;
            } else {
              audio.playPadTick();
              this.callbacks.onBanner(
                `${ent.config.label.toUpperCase()} — PAID $${paid.toLocaleString()} / LEFT $${(ent.config.cost - paid).toLocaleString()}`
              );
              this.emitHud();
            }
          }
        }

        if (!ent.unlocked) {
          nearestPad = {
            id: ent.id,
            label: ent.config.label,
            paid,
            cost: ent.config.cost,
            remaining: Math.max(0, ent.config.cost - paid),
          };
        }
      }
    }

    const hash = nearestPad ? `${nearestPad.id}_${nearestPad.paid}` : 'none';
    if (hash !== this.lastPadHash) {
      this.lastPadHash = hash;
      this.activePad = nearestPad;
      this.emitHud();
    }
  }

  private handlePassiveIncome(dt: number) {
    this.passiveTimer += dt;
    if (this.passiveTimer >= 1.0) {
      this.passiveTimer = 0;
      if (this.managedBasePassivePerSec > 0) {
        const earned = Math.round(this.managedBasePassivePerSec * this.getEffectiveCashMultiplier());
        if (earned > 0) {
          this.cash += earned;
          this.callbacks.onCashEarned?.(earned);
          this.effects?.spawnCashPopup(
            new THREE.Vector3(this.root.position.x, 3.1, this.root.position.z),
            earned,
            true
          );
          this.emitHud();
        }
      }
    }
  }

  public addCash(amount: number) {
    this.cash += amount;
    this.callbacks.onCashEarned?.(amount);
    audio.playCashChime();
    this.effects?.spawnCashPopup(
      new THREE.Vector3(this.root.position.x, 2.8, this.root.position.z),
      amount,
      true
    );
    this.emitHud();
  }

  public reset(startingCash = 40) {
    this.root.position.set(0, 0, 3.6);
    this.root.rotation.y = 0;
    this.velocity.set(0, 0, 0);
    this.cash = startingCash;
    this.padPaid.clear();
    this.activePad = null;
    this.nearbySite = null;
    this.lastPadHash = '';
    this.lastSiteId = '';
    this.setScooterActive(false);
    this.applyUpgradeLevels({ ...DEFAULT_UPGRADES });

    while (this.stack.length > 0) {
      const item = this.stack.pop()!;
      this.stackAnchor.remove(item.mesh);
    }
    while (this.flyingDrops.length > 0) {
      const fd = this.flyingDrops.pop()!;
      this.city.scene.remove(fd.mesh);
    }
    while (this.cashBills.length > 0) {
      const b = this.cashBills.pop()!;
      this.city.scene.remove(b.mesh);
    }
    this.setHint('Drag anywhere on screen to brew Tea & stock the Counter!');
    this.emitHud();
  }

  private setHint(hint: string) {
    this.lastHint = hint;
  }

  private emitHud() {
    this.callbacks.onHudChange({
      cash: Math.floor(this.cash),
      stackCount: this.stack.length,
      maxStack: this.maxStack,
      cashMultiplier: this.cashMultiplier,
      scooterActive: this.scooterActive,
      hint: this.lastHint,
      activePad: this.activePad,
      nearbySite: this.nearbySite,
    });
  }
}
