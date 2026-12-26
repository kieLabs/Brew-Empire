import * as THREE from 'three';
import {
  BusinessStationSpec,
  INTERACTIVE_BUSINESSES,
  InteractiveBusinessSpec,
  NewBusinessProductId,
} from '@/data/businesses/four-new-businesses';
import { CITY_PALETTE } from '@/data/cities/city1-brew-city';
import { CityBuilder } from '@/engine/city/CityBuilder';
import { MiniMapActor } from '@/engine/ai/AISystem';

interface BizStockItem {
  productId: NewBusinessProductId;
  price: number;
  mesh: THREE.Group;
}

interface BizCustomer {
  id: number;
  businessId: string;
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  heldItem: THREE.Group;
  bubbleMesh: THREE.Mesh;
  state: 'to_queue' | 'queuing' | 'to_rest' | 'resting' | 'leaving';
  queueIndex: number;
  itemsNeeded: number;
  itemsReceived: number;
  isVip: boolean;
  targetPos: THREE.Vector3;
  restSpotIdx: number;
  stayTimer: number;
  walkCycle: number;
  speed: number;
}

type BizStaffState =
  | 'to_post'
  | 'at_post'
  | 'to_fetch'
  | 'fetching'
  | 'to_deposit'
  | 'depositing'
  | 'covering_counter';

interface BizStaffAgent {
  key: string;
  businessId: string;
  role: 'cashier' | 'runner' | 'hr';
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  stackAnchor: THREE.Group;
  carried: Array<{ station: BusinessStationSpec; mesh: THREE.Group }>;
  state: BizStaffState;
  stationIndex: number;
  targetPos: THREE.Vector3;
  postPos: THREE.Vector3;
  timer: number;
  emptyWaitTimer: number;
  walkCycle: number;
  speed: number;
  maxCarry: number;
}

interface BusinessRuntime {
  spec: InteractiveBusinessSpec;
  stocks: Map<NewBusinessProductId, BizStockItem[]>;
  occupiedRestSpots: Set<number>;
  spawnTimer: number;
  spawnCounter: number;
}

export interface InteractiveBusinessCallbacks {
  onSpawnCash: (dropPos: THREE.Vector3, amount: number) => void;
  onOrderServed?: () => void;
  onBanner?: (text: string) => void;
}

// Strict Customer Palette: ZERO White and ZERO Red (reserved exclusively for AI Staff)
const CUSTOMER_SHIRTS = [0x2563eb, 0x9333ea, 0x0d9488, 0xea580c, 0x16a34a, 0x0284c7, 0xd97706];
const SERVER_WHITE_SHIRT = 0xffffff;
const SERVER_RED_CAP = 0xdc2626;
const MANAGER_GOLD_CAP = 0xf59e0b;

export class InteractiveBusinessEngine {
  private readonly city: CityBuilder;
  private readonly callbacks: InteractiveBusinessCallbacks;

  private readonly runtimes = new Map<string, BusinessRuntime>();
  private readonly customers: BizCustomer[] = [];
  private readonly staff: BizStaffAgent[] = [];
  private readonly bubbleCache = new Map<string, THREE.MeshBasicMaterial>();

  private hiredCounts: Record<string, number> = {};
  private maxStackPerLane = 6;
  private nextId = 1;
  private staffSyncTimer = 0;

  constructor(city: CityBuilder, callbacks: InteractiveBusinessCallbacks) {
    this.city = city;
    this.callbacks = callbacks;

    for (const spec of INTERACTIVE_BUSINESSES) {
      const stocks = new Map<NewBusinessProductId, BizStockItem[]>();
      spec.stations.forEach((st) => stocks.set(st.productId, []));
      this.runtimes.set(spec.id, {
        spec,
        stocks,
        occupiedRestSpots: new Set<number>(),
        spawnTimer: 1.8,
        spawnCounter: 0,
      });
    }
  }

  public setMaxStackPerProduct(limit: number) {
    this.maxStackPerLane = Math.max(6, Math.min(28, limit));
  }

  public syncHiredStaff(areaStaff: Record<string, number>) {
    this.hiredCounts = { ...areaStaff };
    this.ensureStaffSpawned();
  }

  private getBubbleMaterial(text: string, bg = '#FFFFFF', fg = '#0F172A'): THREE.MeshBasicMaterial {
    const key = `${text}_${bg}_${fg}`;
    if (!this.bubbleCache.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 88;
      const ctx = canvas.getContext('2d')!;

      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(6, 6, 244, 76, 22);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 45);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.bubbleCache.set(key, new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    }
    return this.bubbleCache.get(key)!;
  }

  // ==================== 13 LOW-POLY 3D PRODUCT MESHES ====================

  public createProductProp(productId: NewBusinessProductId): THREE.Group {
    const g = new THREE.Group();
    const mats = this.city.mats;

    switch (productId) {
      case 'wood_log': {
        [-0.12, 0.12].forEach((ox) => {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 8), mats.wood);
          log.rotation.z = Math.PI / 2;
          log.position.set(0, 0.12, ox);
          g.add(log);
        });
        const topLog = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.52, 8), mats.woodLight);
        topLog.rotation.z = Math.PI / 2;
        topLog.position.set(0, 0.23, 0);
        g.add(topLog);
        break;
      }
      case 'wood_chair': {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.36), mats.woodLight);
        seat.position.y = 0.18;
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.06), mats.wood);
        back.position.set(0, 0.31, -0.15);
        g.add(seat, back);
        [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.05), mats.wood);
          leg.position.set(lx, 0.09, lz);
          g.add(leg);
        });
        break;
      }
      case 'wood_table': {
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.38), mats.amberGold);
        top.position.y = 0.24;
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.26), mats.wood);
        base.position.y = 0.11;
        g.add(top, base);
        break;
      }
      case 'rest_thali': {
        const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.04, 10), mats.white);
        plate.position.y = 0.02;
        const curry1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.09, 8), mats.amberGold);
        curry1.position.set(-0.09, 0.08, -0.05);
        const curry2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.09, 8), mats.saleCoral);
        curry2.position.set(0.09, 0.08, -0.05);
        const rice = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.warmCream);
        rice.scale.set(1, 0.6, 1);
        rice.position.set(0, 0.08, 0.1);
        g.add(plate, curry1, curry2, rice);
        break;
      }
      case 'rest_drink': {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.3, 10), mats.glass);
        cup.position.y = 0.15;
        const juice = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.22, 10), mats.amberGold);
        juice.position.y = 0.13;
        const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 6), mats.saleCoral);
        straw.position.set(0.03, 0.31, 0);
        g.add(cup, juice, straw);
        break;
      }
      case 'lodge_key': {
        const towel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.32), mats.white);
        towel.position.y = 0.08;
        const keyTag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.14), mats.goldBright);
        keyTag.position.y = 0.19;
        g.add(towel, keyTag);
        break;
      }
      case 'med_pack': {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.32), mats.white);
        box.position.y = 0.11;
        const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.06), mats.saleCoral);
        c1.position.y = 0.23;
        const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.18), mats.saleCoral);
        c2.position.y = 0.23;
        g.add(box, c1, c2);
        break;
      }
      case 'med_tonic': {
        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 10), mats.coastalBlue);
        bottle.position.y = 0.14;
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.07, 8), mats.white);
        cap.position.y = 0.31;
        g.add(bottle, cap);
        break;
      }
      case 'med_kit': {
        const kit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.32), mats.brewGreen);
        kit.position.y = 0.12;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.07), mats.white);
        strip.position.y = 0.25;
        const strip2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.2), mats.white);
        strip2.position.y = 0.25;
        g.add(kit, strip, strip2);
        break;
      }
      case 'mall_grocery': {
        const basket = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.32), mats.brewGreen);
        basket.position.y = 0.1;
        const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), mats.amberGold);
        f1.position.set(-0.08, 0.23, 0);
        const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.12, 0.13), mats.saleCoral);
        f2.position.set(0.08, 0.23, 0);
        g.add(basket, f1, f2);
        break;
      }
      case 'mall_clothes': {
        const fashionMat = mats.get('fashionBox', 0xec4899);
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.34), fashionMat);
        box.position.y = 0.11;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.1), mats.white);
        rib.position.y = 0.21;
        g.add(box, rib);
        break;
      }
      case 'mall_tech': {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.34), mats.darkRoof);
        box.position.y = 0.1;
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.24), mats.coastalBlue);
        screen.position.y = 0.21;
        g.add(box, screen);
        break;
      }
      case 'mall_toys': {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.34), mats.goldBright);
        box.position.y = 0.12;
        const cube = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), mats.get('toyBlue', 0x3b82f6));
        cube.position.set(0, 0.27, 0);
        g.add(box, cube);
        break;
      }
    }

    return g;
  }

  // ==================== PLAYER & COUNTER INTERACTION API ====================

  public findNearbyPickupStation(px: number, pz: number): { businessId: string; station: BusinessStationSpec } | null {
    for (const rt of this.runtimes.values()) {
      if (!this.city.entities.get(rt.spec.id)?.unlocked) continue;
      for (const st of rt.spec.stations) {
        if (Math.hypot(px - st.pickupPos[0], pz - st.pickupPos[1]) < 2.25) {
          return { businessId: rt.spec.id, station: st };
        }
      }
    }
    return null;
  }

  public findNearbyCounter(px: number, pz: number): InteractiveBusinessSpec | null {
    for (const rt of this.runtimes.values()) {
      if (!this.city.entities.get(rt.spec.id)?.unlocked) continue;
      const [cx, cz] = rt.spec.counterStandPos;
      if (Math.abs(px - cx) < 4.8 && Math.abs(pz - cz) < 2.3) {
        return rt.spec;
      }
    }
    return null;
  }

  public hasCounterSpace(businessId: string, productId?: NewBusinessProductId): boolean {
    const rt = this.runtimes.get(businessId);
    if (!rt) return false;
    if (productId) {
      return (rt.stocks.get(productId)?.length ?? 0) < this.maxStackPerLane;
    }
    for (const col of rt.stocks.values()) {
      if (col.length < this.maxStackPerLane) return true;
    }
    return false;
  }

  public getCounterStockCount(businessId: string): number {
    const rt = this.runtimes.get(businessId);
    if (!rt) return 0;
    let total = 0;
    rt.stocks.forEach((col) => {
      total += col.length;
    });
    return total;
  }

  public getNextCounterDropPos(businessId: string, productId: NewBusinessProductId): THREE.Vector3 {
    const rt = this.runtimes.get(businessId);
    if (!rt) return new THREE.Vector3();
    const st = rt.spec.stations.find((s) => s.productId === productId) ?? rt.spec.stations[0];
    const col = rt.stocks.get(st.productId) ?? [];
    return new THREE.Vector3(st.lanePos[0], rt.spec.counterHeightY + col.length * st.stackHeight, st.lanePos[1]);
  }

  public placeItemOnCounter(businessId: string, productId: NewBusinessProductId): boolean {
    const rt = this.runtimes.get(businessId);
    if (!rt) return false;
    const st = rt.spec.stations.find((s) => s.productId === productId);
    if (!st) return false;
    const col = rt.stocks.get(productId);
    if (!col || col.length >= this.maxStackPerLane) return false;

    const pos = this.getNextCounterDropPos(businessId, productId);
    const mesh = this.createProductProp(productId);
    mesh.position.copy(pos);
    this.city.scene.add(mesh);
    col.push({ productId, price: st.price, mesh });
    return true;
  }

  private popHighestValueItem(businessId: string): { productId: NewBusinessProductId; price: number } | null {
    const rt = this.runtimes.get(businessId);
    if (!rt) return null;

    // Serve highest-priced available item on counter first
    const ordered = [...rt.spec.stations].sort((a, b) => b.price - a.price);
    for (const st of ordered) {
      const col = rt.stocks.get(st.productId);
      if (col && col.length > 0) {
        const item = col.pop()!;
        this.city.scene.remove(item.mesh);
        return { productId: item.productId, price: item.price };
      }
    }
    return null;
  }

  public serveFromCounterStock(
    businessId: string
  ): { targetPos: THREE.Vector3; cashPos: THREE.Vector3; payout: number; isVip: boolean } | null {
    const rt = this.runtimes.get(businessId);
    if (!rt || this.getCounterStockCount(businessId) === 0) return null;

    const front = this.customers.find(
      (c) => c.businessId === businessId && c.state === 'queuing' && c.queueIndex === 0
    );
    if (!front) return null;

    const taken = this.popHighestValueItem(businessId);
    if (!taken) return null;

    front.itemsReceived++;
    front.root.remove(front.heldItem);
    front.heldItem = this.createProductProp(taken.productId);
    front.heldItem.position.set(0.32, 1.08, 0.35);
    front.heldItem.visible = true;
    front.root.add(front.heldItem);

    const hrBoost = (this.hiredCounts[rt.spec.hrStaffId] ?? 0) > 0 ? 1.25 : 1.0;
    const payout = Math.round(taken.price * (front.isVip ? 2.5 : 1.0) * hrBoost);
    const cashPos = new THREE.Vector3(rt.spec.cashDropPos[0], 0, rt.spec.cashDropPos[1]);
    const targetPos = front.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));

    const remaining = front.itemsNeeded - front.itemsReceived;
    if (remaining > 0) {
      front.bubbleMesh.material = this.getBubbleMaterial(
        front.isVip ? `VIP ${remaining}x` : `${remaining}x Left`,
        front.isVip ? '#FEF08A' : '#FFFFFF'
      );
    } else {
      // Send served guest to an open Lodge Room / Hospital Bed / Showroom Seat / Lounge Bench
      let freeIdx = -1;
      for (let i = 0; i < rt.spec.restSpots.length; i++) {
        if (!rt.occupiedRestSpots.has(i)) {
          freeIdx = i;
          break;
        }
      }

      if (freeIdx >= 0) {
        rt.occupiedRestSpots.add(freeIdx);
        front.restSpotIdx = freeIdx;
        front.state = 'to_rest';
        const spot = rt.spec.restSpots[freeIdx];
        front.targetPos.set(spot.seatPos[0], 0, spot.seatPos[1]);
        front.bubbleMesh.material = this.getBubbleMaterial('Great Service!', '#DCFCE7', '#166534');
      } else {
        front.state = 'leaving';
        front.targetPos.set(rt.spec.spawnEntry[0], 0, rt.spec.spawnEntry[1]);
        front.bubbleMesh.material = this.getBubbleMaterial('Thank You!', '#DCFCE7', '#166534');
      }
      this.reflowQueue(businessId);
    }

    this.callbacks.onOrderServed?.();
    return { targetPos, cashPos, payout, isVip: front.isVip };
  }

  // ==================== HUMANOID BUILDERS ====================

  private buildUniformStaffMesh(tagText: string, isManager: boolean) {
    const mats = this.city.mats;
    const root = new THREE.Group();
    const skinMat = mats.get('aiSkin', 0xfdba74);
    const whiteMat = mats.get('serverWhiteShirt', SERVER_WHITE_SHIRT);
    const capColor = isManager ? MANAGER_GOLD_CAP : SERVER_RED_CAP;
    const capMat = mats.get(`uniformCap_${capColor}`, capColor);
    const trimMat = mats.get('serverRedCap', SERVER_RED_CAP);

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), mats.shadowBlob);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.16;
    root.add(shadow);

    const legGeo = new THREE.BoxGeometry(0.22, 0.6, 0.22);
    const leftLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    leftLeg.position.set(-0.15, 0.45, 0);
    const rightLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    rightLeg.position.set(0.15, 0.45, 0);
    root.add(leftLeg, rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.8, 0.4), whiteMat);
    torso.position.y = 1.1;
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.46, 0.06), trimMat);
    tie.position.set(0, 1.12, 0.21);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), skinMat);
    head.position.y = 1.8;

    const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.56), capMat);
    capTop.position.y = 2.1;
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.26), capMat);
    capBrim.position.set(0, 2.02, 0.34);

    root.add(torso, tie, head, capTop, capBrim);

    const tag = new THREE.Mesh(
      new THREE.PlaneGeometry(1.65, 0.44),
      this.getBubbleMaterial(tagText, isManager ? '#F59E0B' : '#DC2626', isManager ? '#0F172A' : '#FFFFFF')
    );
    tag.position.set(0, 2.75, 0);
    root.add(tag);

    return { root, leftLeg, rightLeg };
  }

  private buildCustomerMesh(shirtColor: number, isVip: boolean) {
    const mats = this.city.mats;
    const root = new THREE.Group();
    const skinMat = mats.get('aiSkin', 0xfdba74);
    const shirtMat = mats.get(`shirt_${shirtColor}`, shirtColor);

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), mats.shadowBlob);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.16;
    root.add(shadow);

    const legGeo = new THREE.BoxGeometry(0.22, 0.6, 0.22);
    const leftLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    leftLeg.position.set(-0.15, 0.45, 0);
    const rightLeg = new THREE.Mesh(legGeo, mats.darkRoof);
    rightLeg.position.set(0.15, 0.45, 0);
    root.add(leftLeg, rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.78, 0.38), shirtMat);
    torso.position.y = 1.1;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), skinMat);
    head.position.y = 1.8;
    root.add(torso, head);

    if (isVip) {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.22, 6), mats.goldBright);
      crown.position.y = 2.18;
      root.add(crown);
    }

    return { root, leftLeg, rightLeg };
  }

  // ==================== STAFF SPAWNING (PER BUSINESS) ====================

  private ensureStaffSpawned() {
    for (const rt of this.runtimes.values()) {
      if (!this.city.entities.get(rt.spec.id)?.unlocked) continue;
      const spec = rt.spec;

      // 1. Dedicated Cashier (Dealer)
      if ((this.hiredCounts[spec.cashierStaffId] ?? 0) > 0) {
        const key = `${spec.id}_cashier`;
        if (!this.staff.some((s) => s.key === key)) {
          const { root, leftLeg, rightLeg } = this.buildUniformStaffMesh(`${spec.shortName.toUpperCase()} CASHIER`, false);
          root.position.set(spec.counterStandPos[0], 0, spec.counterStandPos[1] - 0.6);
          const stackAnchor = new THREE.Group();
          stackAnchor.position.set(0, 1.05, 0.55);
          root.add(stackAnchor);
          this.city.scene.add(root);

          this.staff.push({
            key,
            businessId: spec.id,
            role: 'cashier',
            root,
            leftLeg,
            rightLeg,
            stackAnchor,
            carried: [],
            state: 'to_post',
            stationIndex: 0,
            targetPos: new THREE.Vector3(spec.counterStandPos[0], 0, spec.counterStandPos[1]),
            postPos: new THREE.Vector3(spec.counterStandPos[0], 0, spec.counterStandPos[1]),
            timer: 0,
            emptyWaitTimer: 0,
            walkCycle: 0,
            speed: 4.5,
            maxCarry: 3,
          });
        }
      }

      // 2. Stock Runners (Up to 2 per business, non-overlapping deposit offsets)
      const runnerCount = Math.min(2, this.hiredCounts[spec.runnerStaffId] ?? 0);
      for (let i = 0; i < runnerCount; i++) {
        const key = `${spec.id}_runner_${i}`;
        if (!this.staff.some((s) => s.key === key)) {
          const { root, leftLeg, rightLeg } = this.buildUniformStaffMesh(`${spec.shortName.toUpperCase()} RUNNER`, false);
          const firstSt = spec.stations[i % spec.stations.length];
          root.position.set(spec.counterStandPos[0] + (i === 0 ? -1.8 : 1.8), 0, spec.counterStandPos[1] - 1.2);
          const stackAnchor = new THREE.Group();
          stackAnchor.position.set(0, 1.05, 0.55);
          root.add(stackAnchor);
          this.city.scene.add(root);

          this.staff.push({
            key,
            businessId: spec.id,
            role: 'runner',
            root,
            leftLeg,
            rightLeg,
            stackAnchor,
            carried: [],
            state: 'to_fetch',
            stationIndex: i % spec.stations.length,
            targetPos: new THREE.Vector3(firstSt.pickupPos[0], 0, firstSt.pickupPos[1]),
            postPos: new THREE.Vector3(spec.counterStandPos[0] + (i === 0 ? -1.8 : 1.8), 0, spec.counterStandPos[1]),
            timer: 0,
            emptyWaitTimer: 0,
            walkCycle: i * 1.3,
            speed: 4.8,
            maxCarry: 4,
          });
        }
      }

      // 3. Branch HR Manager (Gold Cap)
      if ((this.hiredCounts[spec.hrStaffId] ?? 0) > 0) {
        const key = `${spec.id}_hr`;
        if (!this.staff.some((s) => s.key === key)) {
          const { root, leftLeg, rightLeg } = this.buildUniformStaffMesh(`${spec.shortName.toUpperCase()} HR`, true);
          const hx = spec.cashDropPos[0];
          const hz = spec.counterStandPos[1] - 2.6;
          root.position.set(hx, 0, hz);
          const stackAnchor = new THREE.Group();
          root.add(stackAnchor);
          this.city.scene.add(root);

          this.staff.push({
            key,
            businessId: spec.id,
            role: 'hr',
            root,
            leftLeg,
            rightLeg,
            stackAnchor,
            carried: [],
            state: 'at_post',
            stationIndex: 0,
            targetPos: new THREE.Vector3(hx, 0, hz),
            postPos: new THREE.Vector3(hx, 0, hz),
            timer: 0,
            emptyWaitTimer: 0,
            walkCycle: 0,
            speed: 3.5,
            maxCarry: 0,
          });
        }
      }
    }
  }

  // ==================== CUSTOMERS LOOP ====================

  private getQueueFor(businessId: string) {
    return this.customers
      .filter((c) => c.businessId === businessId && (c.state === 'to_queue' || c.state === 'queuing'))
      .sort((a, b) => a.queueIndex - b.queueIndex);
  }

  private getQueueSlotPos(spec: InteractiveBusinessSpec, index: number): THREE.Vector3 {
    return new THREE.Vector3(
      spec.queueAnchor[0] + (index - 1) * 1.18,
      0,
      spec.queueAnchor[1] + (index > 2 ? 0.85 : 0)
    );
  }

  private reflowQueue(businessId: string) {
    const rt = this.runtimes.get(businessId);
    if (!rt) return;
    const queue = this.getQueueFor(businessId);
    queue.forEach((c, idx) => {
      c.queueIndex = idx;
      c.targetPos.copy(this.getQueueSlotPos(rt.spec, idx));
      if (c.state === 'queuing' && c.root.position.distanceTo(c.targetPos) > 0.25) {
        c.state = 'to_queue';
      }
    });
  }

  private spawnCustomerFor(rt: BusinessRuntime) {
    const queue = this.getQueueFor(rt.spec.id);
    if (queue.length >= 4) return;

    rt.spawnCounter++;
    const isVip = rt.spawnCounter % 7 === 0;
    const shirt = isVip
      ? CITY_PALETTE.amberGold
      : CUSTOMER_SHIRTS[(rt.spawnCounter + rt.spec.zone) % CUSTOMER_SHIRTS.length];
    const { root, leftLeg, rightLeg } = this.buildCustomerMesh(shirt, isVip);

    root.position.set(
      rt.spec.spawnEntry[0] + (Math.random() - 0.5) * 4.5,
      0,
      rt.spec.spawnEntry[1]
    );

    const heldItem = this.createProductProp(rt.spec.stations[0].productId);
    heldItem.position.set(0.32, 1.08, 0.35);
    heldItem.visible = false;
    root.add(heldItem);

    const itemsNeeded = isVip ? 2 : Math.random() > 0.65 ? 2 : 1;
    const bubbleMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.55, 0.54),
      this.getBubbleMaterial(
        isVip ? `VIP ${itemsNeeded}x` : `${itemsNeeded}x Order`,
        isVip ? '#FEF08A' : '#FFFFFF',
        '#0F172A'
      )
    );
    bubbleMesh.position.set(0, 2.75, 0);
    root.add(bubbleMesh);

    const qIdx = queue.length;
    this.city.scene.add(root);
    this.customers.push({
      id: this.nextId++,
      businessId: rt.spec.id,
      root,
      leftLeg,
      rightLeg,
      heldItem,
      bubbleMesh,
      state: 'to_queue',
      queueIndex: qIdx,
      itemsNeeded,
      itemsReceived: 0,
      isVip,
      targetPos: this.getQueueSlotPos(rt.spec, qIdx),
      restSpotIdx: -1,
      stayTimer: 0,
      walkCycle: 0,
      speed: isVip ? 3.8 : 3.0 + Math.random() * 0.6,
    });
  }

  // ==================== MAIN UPDATE LOOP ====================

  public update(dt: number) {
    const step = Math.min(dt, 0.05);

    this.staffSyncTimer += step;
    if (this.staffSyncTimer >= 1.2) {
      this.staffSyncTimer = 0;
      this.ensureStaffSpawned();
    }

    // Spawn customers for each unlocked interactive business
    for (const rt of this.runtimes.values()) {
      if (!this.city.entities.get(rt.spec.id)?.unlocked) continue;
      rt.spawnTimer -= step;
      if (rt.spawnTimer <= 0) {
        rt.spawnTimer = 3.2 + Math.random() * 1.4;
        this.spawnCustomerFor(rt);
      }
    }

    this.updateCustomers(step);
    this.updateStaff(step);
  }

  private moveToward(
    root: THREE.Group,
    leftLeg: THREE.Mesh,
    rightLeg: THREE.Mesh,
    target: THREE.Vector3,
    speed: number,
    dt: number,
    walkCycle: number
  ): { arrived: boolean; walkCycle: number } {
    const dx = target.x - root.position.x;
    const dz = target.z - root.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.24) {
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, dt * 10);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, dt * 10);
      return { arrived: true, walkCycle };
    }

    const move = Math.min(dist, speed * dt);
    root.position.x += (dx / dist) * move;
    root.position.z += (dz / dist) * move;
    root.rotation.y = Math.atan2(dx, dz);

    const nextCycle = walkCycle + dt * speed * 2.1;
    const swing = Math.sin(nextCycle) * 0.56;
    leftLeg.rotation.x = swing;
    rightLeg.rotation.x = -swing;
    return { arrived: false, walkCycle: nextCycle };
  }

  private updateCustomers(dt: number) {
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      const rt = this.runtimes.get(c.businessId);
      if (!rt) continue;

      if (c.state === 'to_queue') {
        const res = this.moveToward(c.root, c.leftLeg, c.rightLeg, c.targetPos, c.speed, dt, c.walkCycle);
        c.walkCycle = res.walkCycle;
        if (res.arrived) {
          c.state = 'queuing';
          c.root.rotation.y = Math.PI; // Face North toward counter
        }
      } else if (c.state === 'to_rest') {
        const res = this.moveToward(c.root, c.leftLeg, c.rightLeg, c.targetPos, c.speed, dt, c.walkCycle);
        c.walkCycle = res.walkCycle;
        if (res.arrived) {
          c.state = 'resting';
          c.stayTimer = 5.5;
          c.bubbleMesh.visible = false;
        }
      } else if (c.state === 'resting') {
        c.stayTimer -= dt;
        if (c.stayTimer <= 0) {
          if (c.restSpotIdx >= 0) {
            const spot = rt.spec.restSpots[c.restSpotIdx];
            rt.occupiedRestSpots.delete(c.restSpotIdx);
            c.restSpotIdx = -1;
            const hrBoost = (this.hiredCounts[rt.spec.hrStaffId] ?? 0) > 0 ? 1.25 : 1.0;
            this.callbacks.onSpawnCash(
              new THREE.Vector3(rt.spec.cashDropPos[0], 0, rt.spec.cashDropPos[1]),
              Math.round(spot.tipAmount * hrBoost)
            );
          }
          c.heldItem.visible = false;
          c.state = 'leaving';
          c.targetPos.set(rt.spec.spawnEntry[0], 0, rt.spec.spawnEntry[1]);
        }
      } else if (c.state === 'leaving') {
        const res = this.moveToward(c.root, c.leftLeg, c.rightLeg, c.targetPos, c.speed, dt, c.walkCycle);
        c.walkCycle = res.walkCycle;
        if (res.arrived) {
          this.city.scene.remove(c.root);
          this.customers.splice(i, 1);
        }
      }
    }
  }

  private isCashierAtPost(businessId: string): boolean {
    return this.staff.some((s) => s.businessId === businessId && s.role === 'cashier' && s.state === 'at_post');
  }

  private isAnotherRunnerCovering(businessId: string, excludeKey: string): boolean {
    return this.staff.some(
      (s) => s.businessId === businessId && s.key !== excludeKey && s.state === 'covering_counter'
    );
  }

  private updateStaff(dt: number) {
    for (const s of this.staff) {
      const rt = this.runtimes.get(s.businessId);
      if (!rt) continue;

      const hrActive = (this.hiredCounts[rt.spec.hrStaffId] ?? 0) > 0;
      const speedMult = hrActive ? 1.35 : 1.0;

      // 3. Branch HR Manager supervises openly
      if (s.role === 'hr') {
        s.root.rotation.y = Math.sin(performance.now() * 0.0022) * 0.55;
        continue;
      }

      const hasWaiting = this.customers.some((c) => c.businessId === s.businessId && c.state === 'queuing');
      const totalStock = this.getCounterStockCount(s.businessId);

      // 1. CASHIER (DEALER) LOGIC — Sells at counter, self-fetches if empty!
      if (s.role === 'cashier') {
        if (s.state === 'to_post') {
          const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.postPos, s.speed * speedMult, dt, s.walkCycle);
          s.walkCycle = res.walkCycle;
          if (res.arrived) {
            s.state = 'at_post';
            s.root.rotation.y = 0; // Face South toward customers
            s.timer = 0;
            s.emptyWaitTimer = 0;
          }
        } else if (s.state === 'at_post') {
          s.root.rotation.y = 0;
          if (totalStock > 0 && hasWaiting) {
            s.emptyWaitTimer = 0;
            s.timer += dt * speedMult;
            if (s.timer >= 0.42) {
              s.timer = 0;
              const served = this.serveFromCounterStock(s.businessId);
              if (served) this.callbacks.onSpawnCash(served.cashPos, served.payout);
            }
          } else if (totalStock === 0) {
            const runnerArriving = this.staff.some(
              (r) =>
                r.businessId === s.businessId &&
                r.role === 'runner' &&
                r.state === 'to_deposit' &&
                r.root.position.distanceTo(s.postPos) < 4.0
            );
            if (!runnerArriving) {
              s.emptyWaitTimer += dt;
              if (s.emptyWaitTimer >= 0.85) {
                s.emptyWaitTimer = 0;
                s.stationIndex = (s.stationIndex + 1) % rt.spec.stations.length;
                const st = rt.spec.stations[s.stationIndex];
                s.targetPos.set(st.pickupPos[0], 0, st.pickupPos[1]);
                s.state = 'to_fetch';
              }
            }
          }
        } else if (s.state === 'to_fetch') {
          const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.targetPos, s.speed * speedMult, dt, s.walkCycle);
          s.walkCycle = res.walkCycle;
          if (res.arrived) {
            s.state = 'fetching';
            s.timer = 0;
          }
        } else if (s.state === 'fetching') {
          s.timer += dt * speedMult;
          if (s.timer >= 0.44) {
            s.timer = 0;
            const st = rt.spec.stations[s.stationIndex];
            const prop = this.createProductProp(st.productId);
            prop.position.y = s.carried.length * st.stackHeight;
            s.stackAnchor.add(prop);
            s.carried.push({ station: st, mesh: prop });
            if (s.carried.length >= s.maxCarry) {
              s.targetPos.copy(s.postPos);
              s.state = 'to_deposit';
            }
          }
        } else if (s.state === 'to_deposit') {
          const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.postPos, s.speed * speedMult, dt, s.walkCycle);
          s.walkCycle = res.walkCycle;
          if (res.arrived) {
            s.state = 'depositing';
            s.timer = 0;
          }
        } else if (s.state === 'depositing') {
          s.timer += dt * speedMult;
          if (s.timer >= 0.16) {
            s.timer = 0;
            const top = s.carried[s.carried.length - 1];
            if (top && this.hasCounterSpace(s.businessId, top.station.productId)) {
              s.carried.pop();
              s.stackAnchor.remove(top.mesh);
              this.placeItemOnCounter(s.businessId, top.station.productId);
            } else {
              s.state = 'at_post';
            }
          }
        }
        continue;
      }

      // 2. RUNNER LOGIC — Restocks all products + Covers counter when Cashier is away!
      const cashierPresent = this.isCashierAtPost(s.businessId);
      const coverSpot = new THREE.Vector3(rt.spec.counterStandPos[0], 0, rt.spec.counterStandPos[1]);

      if (s.state === 'covering_counter') {
        if (cashierPresent || totalStock === 0 || !hasWaiting) {
          s.stationIndex = (s.stationIndex + 1) % rt.spec.stations.length;
          const nextSt = rt.spec.stations[s.stationIndex];
          s.targetPos.set(nextSt.pickupPos[0], 0, nextSt.pickupPos[1]);
          s.state = s.carried.length > 0 ? 'to_deposit' : 'to_fetch';
          continue;
        }
        const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, coverSpot, s.speed * speedMult, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.root.rotation.y = 0;
          s.timer += dt * speedMult;
          if (s.timer >= 0.46) {
            s.timer = 0;
            const served = this.serveFromCounterStock(s.businessId);
            if (served) this.callbacks.onSpawnCash(served.cashPos, served.payout);
          }
        }
        continue;
      }

      if (
        !cashierPresent &&
        totalStock > 0 &&
        hasWaiting &&
        s.carried.length === 0 &&
        !this.isAnotherRunnerCovering(s.businessId, s.key)
      ) {
        s.state = 'covering_counter';
        s.timer = 0;
        continue;
      }

      if (s.state === 'to_fetch') {
        const st = rt.spec.stations[s.stationIndex];
        if (!this.hasCounterSpace(s.businessId, st.productId) && s.carried.length === 0) {
          // Switch to another lane that needs stock
          const openIdx = rt.spec.stations.findIndex((x) => this.hasCounterSpace(s.businessId, x.productId));
          if (openIdx >= 0) {
            s.stationIndex = openIdx;
            const nxt = rt.spec.stations[openIdx];
            s.targetPos.set(nxt.pickupPos[0], 0, nxt.pickupPos[1]);
          } else {
            s.leftLeg.rotation.x = THREE.MathUtils.lerp(s.leftLeg.rotation.x, 0, dt * 8);
            s.rightLeg.rotation.x = THREE.MathUtils.lerp(s.rightLeg.rotation.x, 0, dt * 8);
            continue;
          }
        }
        const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.targetPos, s.speed * speedMult, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.state = 'fetching';
          s.timer = 0;
        }
      } else if (s.state === 'fetching') {
        s.timer += dt * speedMult;
        if (s.timer >= 0.46) {
          s.timer = 0;
          const st = rt.spec.stations[s.stationIndex];
          const prop = this.createProductProp(st.productId);
          prop.position.y = s.carried.length * st.stackHeight;
          s.stackAnchor.add(prop);
          s.carried.push({ station: st, mesh: prop });
          if (s.carried.length >= s.maxCarry) {
            s.targetPos.copy(s.postPos);
            s.state = 'to_deposit';
          }
        }
      } else if (s.state === 'to_deposit') {
        const res = this.moveToward(s.root, s.leftLeg, s.rightLeg, s.postPos, s.speed * speedMult, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.state = 'depositing';
          s.timer = 0;
        }
      } else if (s.state === 'depositing') {
        s.timer += dt * speedMult;
        if (s.timer >= 0.16) {
          s.timer = 0;
          const top = s.carried[s.carried.length - 1];
          if (top && this.hasCounterSpace(s.businessId, top.station.productId)) {
            s.carried.pop();
            s.stackAnchor.remove(top.mesh);
            this.placeItemOnCounter(s.businessId, top.station.productId);
          } else if (s.carried.length === 0) {
            if (
              !this.isCashierAtPost(s.businessId) &&
              this.getCounterStockCount(s.businessId) > 0 &&
              hasWaiting &&
              !this.isAnotherRunnerCovering(s.businessId, s.key)
            ) {
              s.state = 'covering_counter';
            } else {
              s.stationIndex = (s.stationIndex + 1) % rt.spec.stations.length;
              const nxt = rt.spec.stations[s.stationIndex];
              s.targetPos.set(nxt.pickupPos[0], 0, nxt.pickupPos[1]);
              s.state = 'to_fetch';
            }
          } else {
            // Current lane full; discard leftover on stack safely so runner keeps moving
            const extra = s.carried.pop()!;
            s.stackAnchor.remove(extra.mesh);
          }
        }
      }
    }
  }

  public getMiniMapActors(): MiniMapActor[] {
    const out: MiniMapActor[] = [];
    this.customers.forEach((c) => {
      out.push({ x: c.root.position.x, z: c.root.position.z, kind: c.isVip ? 'vip' : 'customer' });
    });
    this.staff.forEach((s) => {
      out.push({ x: s.root.position.x, z: s.root.position.z, kind: 'server' });
    });
    return out;
  }

  public reset() {
    this.customers.forEach((c) => this.city.scene.remove(c.root));
    this.customers.length = 0;

    this.staff.forEach((s) => this.city.scene.remove(s.root));
    this.staff.length = 0;

    this.runtimes.forEach((rt) => {
      rt.stocks.forEach((col) => {
        col.forEach((it) => this.city.scene.remove(it.mesh));
        col.length = 0;
      });
      rt.occupiedRestSpots.clear();
      rt.spawnTimer = 1.8;
      rt.spawnCounter = 0;
    });
  }
}
