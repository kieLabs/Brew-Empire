import * as THREE from 'three';
import { AREA_STAFF_ROLES, CITY_PALETTE } from '@/data/cities/city1-brew-city';
import { CityBuilder } from '@/engine/city/CityBuilder';
import { buildDetailedHumanoid, HumanoidRig } from '@/engine/city/HumanoidBuilder';
import { AngryCustomerCall } from '@/engine/save/EmpireExpansionStore';

export type CounterZone = 'z1' | 'z2';
export type CounterProductId = 'hot_tea' | 'iced_tea' | 'pastry';
export type ServerRole = 'cashier_z1' | 'tea_runner' | 'food_runner' | 'cashier_z2';

export interface MiniMapActor {
  x: number;
  z: number;
  kind: 'customer' | 'vip' | 'server' | 'cleaner' | 'public' | 'police' | 'guard' | 'soldier' | 'thief' | 'boss';
}

interface CounterStockItem {
  productId: CounterProductId;
  price: number;
  mesh: THREE.Group;
}

interface TableSlot {
  id: string;
  entityId: string;
  seatPos: THREE.Vector3;
  cupPos: THREE.Vector3;
  occupiedBy: number | null;
  dirty: boolean;
  reservedByCleaner: number | null;
  dirtyCupMesh?: THREE.Group;
  dirtyAlertMesh?: THREE.Mesh;
}

type CustomerState = 'to_queue' | 'queuing' | 'angry_calling' | 'to_table' | 'drinking' | 'leaving';

interface CustomerAgent {
  id: number;
  callId: string;
  rig: HumanoidRig;
  heldItem: THREE.Group;
  bubbleMesh: THREE.Mesh;
  state: CustomerState;
  counter: CounterZone;
  queueIndex: number;
  cupsNeeded: number;
  cupsReceived: number;
  isVip: boolean;
  targetPos: THREE.Vector3;
  assignedTable: TableSlot | null;
  drinkTimer: number;
  waitTimer: number;
  angryTimer: number;
  settleCost: number;
  settledOnce: boolean;
  walkCycle: number;
  speed: number;
}

type ServerState =
  | 'to_post'
  | 'at_post'
  | 'to_fetch'
  | 'fetching'
  | 'to_deposit'
  | 'depositing'
  | 'covering_counter';

interface ServerStaffAgent {
  id: number;
  role: ServerRole;
  assignedCounter: CounterZone;
  rig: HumanoidRig;
  stackAnchor: THREE.Group;
  carried: Array<{ productId: CounterProductId; price: number; mesh: THREE.Group }>;
  state: ServerState;
  fetchProduct: CounterProductId;
  fetchPos: THREE.Vector3;
  depositPos: THREE.Vector3;
  postPos: THREE.Vector3;
  timer: number;
  emptyWaitTimer: number;
  walkCycle: number;
  speed: number;
  maxStack: number;
}

interface AreaWorkerAgent {
  key: string;
  rig: HumanoidRig;
  carriedProp: THREE.Group;
  pointA: THREE.Vector3;
  pointB: THREE.Vector3;
  goingToB: boolean;
  pauseTimer: number;
  walkCycle: number;
  speed: number;
  stationary: boolean;
  facingY: number;
}

interface VenueVisitorAgent {
  entityId: string;
  rig: HumanoidRig;
  heldCup: THREE.Group;
  entryPos: THREE.Vector3;
  spotPos: THREE.Vector3;
  phase: 'entering' | 'visiting' | 'exiting';
  stayTimer: number;
  walkCycle: number;
  speed: number;
}

interface StreetPedestrian {
  rig: HumanoidRig;
  z: number;
  dir: 1 | -1;
  minX: number;
  maxX: number;
  speed: number;
  walkCycle: number;
}

interface DriveThruCarAgent {
  root: THREE.Group;
  waypointIndex: number;
  waitTimer: number;
  served: boolean;
  speed: number;
}

interface BusCommuter {
  rig: HumanoidRig;
  target: THREE.Vector3;
  life: number;
  walkCycle: number;
}

type CleanerState = 'idle' | 'to_table' | 'to_bin';

interface CleanerStaffAgent {
  id: number;
  rig: HumanoidRig;
  heldTrash: THREE.Group;
  state: CleanerState;
  targetTable: TableSlot | null;
  walkCycle: number;
  speed: number;
}

interface FlyingTrash {
  mesh: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
}

export interface StaffHudSnapshot {
  servers: number;
  areaWorkers: number;
  cleaners: number;
  serverCost: number;
  cleanerCost: number;
  hrDeskUnlocked: boolean;
  dirtyTables: number;
  waitingCustomers: number;
  z1CounterStock: number;
  z2CounterStock: number;
  maxLaneStack: number;
  nextServerRoleLabel: string;
}

export interface AICallbacks {
  onSpawnCash: (dropPos: THREE.Vector3, amount: number) => void;
  onStaffChange: (snapshot: StaffHudSnapshot) => void;
  onBanner: (text: string) => void;
  onCupServed?: () => void;
  onTableCleaned?: () => void;
  onAngryTimeout?: (penalty: number, locationLabel: string) => void;
}

// Strict Customer & Public Palette: ZERO White and ZERO Red (reserved for G Tie Staff)
const CUSTOMER_SHIRTS = [0x2563eb, 0x9333ea, 0x0d9488, 0xea580c, 0x16a34a, 0x0284c7, 0xd97706];

const TRASH_BIN_POS = new THREE.Vector3(-7.0, 0, 2.0);
const Z1_QUEUE_ANCHOR = new THREE.Vector3(0, 0, 7.6);
const Z2_QUEUE_ANCHOR = new THREE.Vector3(-5.5, 0, -7.8);
const Z1_CASH_DROP = new THREE.Vector3(3.8, 0, 5.5);
const Z2_CASH_DROP = new THREE.Vector3(-1.2, 0, -10.0);
const Z3_CASH_DROP = new THREE.Vector3(-19.5, 0, -4.0);

const DRIVE_THRU_WAYPOINTS = [
  new THREE.Vector3(-53, 0.1, 10),
  new THREE.Vector3(-53, 0.1, -26),
  new THREE.Vector3(-24, 0.1, -26),
  new THREE.Vector3(-24, 0.1, -8),
  new THREE.Vector3(-24, 0.1, 12),
];

const HQ_INDOOR_DESKS: Array<[number, number]> = [
  [-42.5, -14.25],
  [-39.0, -14.25],
  [-42.5, -9.65],
  [-39.0, -9.65],
];

interface PublicVenueSpec {
  entityId: string;
  entry: [number, number];
  spot: [number, number];
  spread: number;
}

const PUBLIC_VENUES: PublicVenueSpec[] = [
  { entityId: 'z1_south_kiosk', entry: [0, 21.2], spot: [0, 29.8], spread: 2.6 },
  { entityId: 'z2_south_garden', entry: [-24, 21.2], spot: [-24, 34.0], spread: 5.5 },
  { entityId: 'z2_south_foodcourt', entry: [24, 21.2], spot: [24, 34.2], spread: 4.0 },
  { entityId: 'z3_south_bus_hub', entry: [0, 49.5], spot: [0, 43.8], spread: 4.5 },
  { entityId: 'z4_bakery_merger', entry: [25, 8.8], spot: [25, -2.5], spread: 2.8 },
  { entityId: 'z4_roastery_merger', entry: [39, 8.8], spot: [39, -2.5], spread: 2.8 },
  { entityId: 'z5_metro_kiosk', entry: [-11.5, -52], spot: [-21.5, -52], spread: 3.5 },
  { entityId: 'z5_cinema_lounge', entry: [11.5, -53], spot: [22.0, -53], spread: 4.5 },
  { entityId: 'z5_central_park', entry: [-11.5, -80], spot: [-28.0, -80], spread: 6.5 },
  { entityId: 'z5_tech_tower', entry: [11.5, -81], spot: [24.0, -79], spread: 4.5 },
  { entityId: 'z5_shopping_mall', entry: [-11.5, -110], spot: [-29.0, -108], spread: 7.5 },
  { entityId: 'z5_vault_plaza', entry: [11.5, -110], spot: [24.0, -110], spread: 4.0 },
  { entityId: 'z6_yacht_club', entry: [-52, -138], spot: [-56, -155], spread: 6.0 },
  { entityId: 'z6_city_stadium', entry: [-28, -138], spot: [-28, -152], spread: 5.5 },
  { entityId: 'z6_airport', entry: [32, -138], spot: [36, -154], spread: 7.5 },
  { entityId: 'z6_brew_tower_hq', entry: [0, -138], spot: [0, -154], spread: 6.0 },
];

const ROLE_ORDER: ServerRole[] = ['cashier_z1', 'tea_runner', 'food_runner', 'cashier_z2'];
const ROLE_LABELS: Record<ServerRole, string> = {
  cashier_z1: 'Cashier (Sells at Counter)',
  tea_runner: 'Tea Runner (Restocks + Backup)',
  food_runner: 'Iced Tea & Burger Runner',
  cashier_z2: 'Cafe Cashier / Flex Runner',
};
const ROLE_TAG: Record<ServerRole, string> = {
  cashier_z1: 'G TIE CASHIER',
  tea_runner: 'G TIE RUNNER',
  food_runner: 'G TIE FOOD',
  cashier_z2: 'G TIE CAFE',
};

const PRODUCT_PRICES: Record<CounterProductId, number> = {
  hot_tea: 5,
  iced_tea: 12,
  pastry: 24,
};

const PRODUCT_STACK_HEIGHT: Record<CounterProductId, number> = {
  hot_tea: 0.34,
  iced_tea: 0.37,
  pastry: 0.28,
};

const ALL_PRODUCTS: CounterProductId[] = ['pastry', 'iced_tea', 'hot_tea'];

export class AISystem {
  private readonly city: CityBuilder;
  private readonly callbacks: AICallbacks;

  private readonly customers: CustomerAgent[] = [];
  private readonly servers: ServerStaffAgent[] = [];
  private readonly areaWorkers: AreaWorkerAgent[] = [];
  private readonly venueVisitors: VenueVisitorAgent[] = [];
  private readonly streetPeds: StreetPedestrian[] = [];
  private readonly cleaners: CleanerStaffAgent[] = [];
  private readonly tableSlots: TableSlot[] = [];
  private readonly flyingTrash: FlyingTrash[] = [];
  private readonly bubbleCache = new Map<string, THREE.MeshBasicMaterial>();

  private readonly driveThruCars: DriveThruCarAgent[] = [];
  private readonly busCommuters: BusCommuter[] = [];
  private downtownBus: THREE.Group | null = null;
  private downtownBusState: 'approaching' | 'boarding' | 'departing' | 'cooldown' = 'cooldown';
  private downtownBusTimer = 5;

  private southBus: THREE.Group | null = null;
  private southBusState: 'approaching' | 'boarding' | 'departing' | 'cooldown' = 'cooldown';
  private southBusTimer = 4;

  private dtSpawnTimer = 3.0;
  private venueSpawnTimer = 1.0;
  private maxStackPerProduct = 6;
  private hiredAreaStaff: Record<string, number> = {};

  private readonly counterStocks: Record<CounterZone, Record<CounterProductId, CounterStockItem[]>> = {
    z1: { hot_tea: [], iced_tea: [], pastry: [] },
    z2: { hot_tea: [], iced_tea: [], pastry: [] },
  };

  private nextId = 1;
  private customerSpawnCount = 0;
  private spawnTimer = 0.8;
  private areaCheckTimer = 0;
  private cleanProgress = 0;
  private lastHudHash = '';

  constructor(city: CityBuilder, callbacks: AICallbacks) {
    this.city = city;
    this.callbacks = callbacks;
    this.initTableSlots();
    this.initStreetPedestrians();
    this.syncAreaWorkers();
    this.emitStaffHud();
  }

  public setMaxStackPerProduct(limit: number) {
    this.maxStackPerProduct = Math.max(6, Math.min(28, limit));
    this.emitStaffHud();
  }

  public syncHiredAreaStaff(counts: Record<string, number>) {
    this.hiredAreaStaff = { ...counts };
    this.syncAreaWorkers();
  }

  private initTableSlots() {
    this.tableSlots.push(
      {
        id: 't_z1_1',
        entityId: 'z1_table_1',
        seatPos: new THREE.Vector3(-7.5, 0, 7.3),
        cupPos: new THREE.Vector3(-7.5, 1.2, 6.0),
        occupiedBy: null,
        dirty: false,
        reservedByCleaner: null,
      },
      {
        id: 't_z1_2',
        entityId: 'z1_table_2',
        seatPos: new THREE.Vector3(7.5, 0, 7.3),
        cupPos: new THREE.Vector3(7.5, 1.2, 6.0),
        occupiedBy: null,
        dirty: false,
        reservedByCleaner: null,
      }
    );

    [-2.6, 1.0, 4.6].forEach((tx, idx) => {
      this.tableSlots.push({
        id: `t_z2_a_${idx}`,
        entityId: 'z2_dining_1',
        seatPos: new THREE.Vector3(tx, 0, -14.5),
        cupPos: new THREE.Vector3(tx, 1.15, -16.0),
        occupiedBy: null,
        dirty: false,
        reservedByCleaner: null,
      });
    });

    [-2.6, 1.0, 4.6].forEach((tx, idx) => {
      this.tableSlots.push({
        id: `t_z2_b_${idx}`,
        entityId: 'z2_dining_2',
        seatPos: new THREE.Vector3(tx, 0, -22.5),
        cupPos: new THREE.Vector3(tx, 1.15, -24.0),
        occupiedBy: null,
        dirty: false,
        reservedByCleaner: null,
      });
    });
  }

  private initStreetPedestrians() {
    const specs: Array<{ x: number; z: number; dir: 1 | -1; minX: number; maxX: number }> = [
      { x: -38, z: 9.6, dir: 1, minX: -68, maxX: 68 },
      { x: 18, z: 9.6, dir: -1, minX: -68, maxX: 68 },
      { x: -50, z: 20.6, dir: 1, minX: -72, maxX: 72 },
      { x: 28, z: 20.6, dir: -1, minX: -72, maxX: 72 },
      { x: -24, z: 49.4, dir: 1, minX: -68, maxX: 68 },
      { x: 24, z: 49.4, dir: -1, minX: -68, maxX: 68 },
      { x: -34, z: 86.5, dir: 1, minX: -60, maxX: 60 },
      { x: 34, z: 86.5, dir: -1, minX: -60, maxX: 60 },
    ];

    specs.forEach((sp, idx) => {
      const col = CUSTOMER_SHIRTS[idx % CUSTOMER_SHIRTS.length];
      const rig = buildDetailedHumanoid(this.city.mats, {
        archetype: 'customer',
        shirtColor: col,
        skinIndex: idx,
      });
      rig.root.position.set(sp.x, 0, sp.z);
      rig.root.rotation.y = sp.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.city.scene.add(rig.root);
      this.streetPeds.push({
        rig,
        z: sp.z,
        dir: sp.dir,
        minX: sp.minX,
        maxX: sp.maxX,
        speed: 2.3 + (idx % 3) * 0.35,
        walkCycle: idx * 1.4,
      });
    });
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
      ctx.font = 'bold 25px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 128, 45);

      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.bubbleCache.set(key, new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    }
    return this.bubbleCache.get(key)!;
  }

  private createFlatSignMesh(text: string, w: number, h: number, bg: string, fg: string): THREE.Mesh {
    const mat = this.getBubbleMaterial(text, bg, fg);
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  }

  private buildStaffRig(tagText: string, archetype: 'worker' | 'manager' | 'cleaner'): HumanoidRig {
    const rig = buildDetailedHumanoid(this.city.mats, { archetype });
    const tag = this.createFlatSignMesh(
      tagText,
      1.75,
      0.44,
      archetype === 'manager' ? '#F59E0B' : '#DC2626',
      archetype === 'manager' ? '#0F172A' : '#FFFFFF'
    );
    tag.position.set(0, 2.75, 0);
    rig.root.add(tag);
    return rig;
  }

  public createProductProp(productId: CounterProductId): THREE.Group {
    const g = new THREE.Group();
    const mats = this.city.mats;

    if (productId === 'pastry') {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.04, 10), mats.white);
      plate.position.y = 0.02;
      const bottomBun = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.08, 10), mats.amberGold);
      bottomBun.position.y = 0.08;
      const patty = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 10), mats.wood);
      patty.position.y = 0.14;
      const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.035, 10), mats.parkGrass);
      lettuce.position.y = 0.19;
      const topBun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mats.amberGold);
      topBun.scale.set(1, 0.5, 1);
      topBun.position.y = 0.23;
      g.add(plate, bottomBun, patty, lettuce, topBun);
    } else if (productId === 'iced_tea') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.32, 10), mats.glass);
      body.position.y = 0.16;
      const drink = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.1, 0.23, 10),
        mats.get('icedTeaLiquid', 0x0284c7)
      );
      drink.position.y = 0.13;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 10), mats.white);
      lid.position.y = 0.33;
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 6), mats.pineTeal);
      straw.position.set(0.04, 0.39, 0);
      straw.rotation.z = -0.15;
      g.add(body, drink, lid, straw);
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.3, 10), mats.warmCream);
      body.position.y = 0.15;
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.135, 0.11, 10), mats.pineTeal);
      sleeve.position.y = 0.14;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.17, 0.05, 10), mats.white);
      lid.position.y = 0.31;
      g.add(body, sleeve, lid);
    }

    return g;
  }

  private createDeliveryBoxProp(color: number): THREE.Group {
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.42, 0.48),
      this.city.mats.get(`dbox_${color}`, color)
    );
    box.position.y = 0.21;
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.14), this.city.mats.warmCream);
    tape.position.y = 0.24;
    g.add(box, tape);
    return g;
  }

  private createTrashCupProp(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.11, 0.28, 8),
      this.city.mats.get('trashCupMat', 0x64748b)
    );
    body.position.y = 0.14;
    g.add(body);
    return g;
  }

  // ==================== ANGRY CUSTOMER PHONE CALL & $10-$100 SETTLEMENT ====================

  public getAngryCalls(): AngryCustomerCall[] {
    return this.customers
      .filter((c) => c.state === 'angry_calling')
      .map((c) => ({
        id: c.callId,
        source: 'cafe' as const,
        locationLabel: c.counter === 'z2' ? 'G Tie Corner Cafe' : 'G Tie Tea Cart',
        settleCost: c.settleCost,
        secondsLeft: Math.max(0, Math.ceil(c.angryTimer)),
        x: c.rig.root.position.x,
        z: c.rig.root.position.z,
      }));
  }

  public settleAngryCall(callId: string): boolean {
    const c = this.customers.find((x) => x.callId === callId && x.state === 'angry_calling');
    if (!c) return false;

    c.state = 'queuing';
    c.waitTimer = 0;
    c.angryTimer = 0;
    c.settledOnce = true;
    c.rig.phoneMesh.visible = false;
    c.rig.rightArm.rotation.x = 0;
    const left = Math.max(1, c.cupsNeeded - c.cupsReceived);
    c.bubbleMesh.material = this.getBubbleMaterial(
      `Settled! ${left}x`,
      '#DCFCE7',
      '#166534'
    );
    this.emitStaffHud();
    return true;
  }

  // ==================== VERTICAL STACKED COUNTER LANES ====================

  private getColumnBasePos(counter: CounterZone, productId: CounterProductId): THREE.Vector3 {
    if (counter === 'z1') {
      const x = productId === 'hot_tea' ? -1.3 : productId === 'iced_tea' ? -0.15 : 0.72;
      return new THREE.Vector3(x, 1.26, 5.95);
    }
    const x = productId === 'hot_tea' ? -7.7 : productId === 'iced_tea' ? -5.5 : -3.3;
    return new THREE.Vector3(x, 1.43, -10.0);
  }

  public hasCounterSpace(counter: CounterZone, productId?: CounterProductId): boolean {
    if (productId) {
      return this.counterStocks[counter][productId].length < this.maxStackPerProduct;
    }
    return ALL_PRODUCTS.some((p) => this.counterStocks[counter][p].length < this.maxStackPerProduct);
  }

  public getCounterStockCount(counter: CounterZone): number {
    const bucket = this.counterStocks[counter];
    return bucket.hot_tea.length + bucket.iced_tea.length + bucket.pastry.length;
  }

  public getNextCounterDropPos(counter: CounterZone, productId: CounterProductId): THREE.Vector3 {
    const col = this.counterStocks[counter][productId];
    const base = this.getColumnBasePos(counter, productId);
    const stepH = PRODUCT_STACK_HEIGHT[productId];
    return new THREE.Vector3(base.x, base.y + col.length * stepH, base.z);
  }

  public placeItemOnCounter(counter: CounterZone, productId: CounterProductId, price: number): boolean {
    const col = this.counterStocks[counter][productId];
    if (col.length >= this.maxStackPerProduct) return false;

    const pos = this.getNextCounterDropPos(counter, productId);
    const mesh = this.createProductProp(productId);
    mesh.position.copy(pos);
    this.city.scene.add(mesh);

    col.push({ productId, price, mesh });
    this.emitStaffHud();
    return true;
  }

  private popTopItemFromCounter(counter: CounterZone): { productId: CounterProductId; price: number } | null {
    const bucket = this.counterStocks[counter];
    for (const prodId of ALL_PRODUCTS) {
      const col = bucket[prodId];
      if (col.length > 0) {
        const item = col.pop()!;
        this.city.scene.remove(item.mesh);
        this.emitStaffHud();
        return { productId: item.productId, price: item.price };
      }
    }
    return null;
  }

  public serveFromCounterStock(
    counter: CounterZone
  ): { targetPos: THREE.Vector3; cashPos: THREE.Vector3; payout: number; isVip: boolean; productId: CounterProductId } | null {
    if (this.getCounterStockCount(counter) === 0) return null;
    const front = this.customers.find(
      (c) => c.counter === counter && (c.state === 'queuing' || c.state === 'angry_calling') && c.queueIndex === 0
    );
    if (!front) return null;

    const taken = this.popTopItemFromCounter(counter);
    if (!taken) return null;

    const res = this.deliverToCustomer(front, counter, taken.price, taken.productId);
    this.callbacks.onCupServed?.();
    return { ...res, productId: taken.productId };
  }

  // ==================== LOCAL PUBLIC VISITORS ACROSS ALL UNLOCKED AREAS ====================

  private updateVenueVisitors(dt: number) {
    this.venueSpawnTimer -= dt;
    if (this.venueSpawnTimer <= 0 && this.venueVisitors.length < 36) {
      this.venueSpawnTimer = 1.0;

      const unlockedVenues = PUBLIC_VENUES.filter((v) => {
        if (!this.city.entities.get(v.entityId)?.unlocked) return false;
        const countHere = this.venueVisitors.filter((a) => a.entityId === v.entityId).length;
        return countHere < 4;
      });

      if (unlockedVenues.length > 0) {
        const chosen = unlockedVenues[Math.floor(Math.random() * unlockedVenues.length)];
        const shirt = CUSTOMER_SHIRTS[Math.floor(Math.random() * CUSTOMER_SHIRTS.length)];
        const rig = buildDetailedHumanoid(this.city.mats, { archetype: 'customer', shirtColor: shirt });

        const entryPos = new THREE.Vector3(
          chosen.entry[0] + (Math.random() - 0.5) * 3.0,
          0,
          chosen.entry[1] + (Math.random() - 0.5) * 2.0
        );
        const spotPos = new THREE.Vector3(
          chosen.spot[0] + (Math.random() - 0.5) * chosen.spread,
          0,
          chosen.spot[1] + (Math.random() - 0.5) * Math.min(4, chosen.spread * 0.6)
        );

        rig.root.position.copy(entryPos);

        const prodPick: CounterProductId =
          Math.random() > 0.65 ? 'pastry' : Math.random() > 0.45 ? 'iced_tea' : 'hot_tea';
        const heldCup = this.createProductProp(prodPick);
        heldCup.position.set(0.32, 1.08, 0.35);
        heldCup.visible = false;
        rig.root.add(heldCup);

        this.city.scene.add(rig.root);
        this.venueVisitors.push({
          entityId: chosen.entityId,
          rig,
          heldCup,
          entryPos,
          spotPos,
          phase: 'entering',
          stayTimer: 4.5 + Math.random() * 4.0,
          walkCycle: 0,
          speed: 2.7 + Math.random() * 0.7,
        });
      }
    }

    for (let i = this.venueVisitors.length - 1; i >= 0; i--) {
      const v = this.venueVisitors[i];
      if (v.phase === 'entering') {
        const res = this.moveToward(v.rig, v.spotPos, v.speed, dt, v.walkCycle);
        v.walkCycle = res.walkCycle;
        if (res.arrived) {
          v.phase = 'visiting';
          v.heldCup.visible = true;
        }
      } else if (v.phase === 'visiting') {
        v.stayTimer -= dt;
        if (v.stayTimer <= 0) {
          v.phase = 'exiting';
        }
      } else {
        const res = this.moveToward(v.rig, v.entryPos, v.speed, dt, v.walkCycle);
        v.walkCycle = res.walkCycle;
        if (res.arrived) {
          this.city.scene.remove(v.rig.root);
          this.venueVisitors.splice(i, 1);
        }
      }
    }
  }

  private updateStreetPedestrians(dt: number) {
    for (const p of this.streetPeds) {
      p.rig.root.position.x += p.dir * p.speed * dt;
      if (p.rig.root.position.x > p.maxX) {
        p.dir = -1;
        p.rig.root.rotation.y = -Math.PI / 2;
      } else if (p.rig.root.position.x < p.minX) {
        p.dir = 1;
        p.rig.root.rotation.y = Math.PI / 2;
      }
      p.walkCycle += dt * p.speed * 2.1;
      const swing = Math.sin(p.walkCycle) * 0.52;
      p.rig.leftLeg.rotation.x = swing;
      p.rig.rightLeg.rotation.x = -swing;
      p.rig.leftArm.rotation.x = -swing * 0.6;
      p.rig.rightArm.rotation.x = swing * 0.6;
    }
  }

  // ==================== INTERACTIVE DRIVE-THRU CARS & G TIE • GAMERKIE BUSES ====================

  private updateDriveThruCars(dt: number) {
    if (!this.city.entities.get('z3_drivethru_window')?.unlocked) return;

    this.dtSpawnTimer -= dt;
    if (this.dtSpawnTimer <= 0 && this.driveThruCars.length < 3) {
      this.dtSpawnTimer = 5.6;
      const colors = [0x3b82f6, 0x0f766e, 0xa855f7, 0xf59e0b, 0x0ea5e9];
      const col = colors[Math.floor(Math.random() * colors.length)];
      const car = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 4.1), this.city.mats.get(`dtcar_${col}`, col));
      body.position.y = 0.6;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 2.1), this.city.mats.glass);
      cabin.position.set(0, 1.25, -0.2);
      const badge = this.city.mats.createSignMesh('G TIE', 1.4, 0.36, '#0F766E', '#FEF08A');
      badge.position.set(0, 1.72, -0.2);
      car.add(body, cabin, badge);
      car.position.copy(DRIVE_THRU_WAYPOINTS[0]);
      this.city.scene.add(car);

      this.driveThruCars.push({
        root: car,
        waypointIndex: 1,
        waitTimer: 0,
        served: false,
        speed: 7.2,
      });
    }

    for (let i = this.driveThruCars.length - 1; i >= 0; i--) {
      const car = this.driveThruCars[i];
      const target = DRIVE_THRU_WAYPOINTS[car.waypointIndex];
      const dx = target.x - car.root.position.x;
      const dz = target.z - car.root.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.4) {
        if (car.waypointIndex === 3 && !car.served) {
          car.waitTimer += dt;
          const staffCount = this.hiredAreaStaff['staff_drivethru'] ?? 0;
          const staffBoost = 1 + staffCount * 0.45;
          if (car.waitTimer >= 2.2 / staffBoost) {
            car.served = true;
            this.callbacks.onSpawnCash(Z3_CASH_DROP, staffCount > 0 ? 28 : 14);
            this.callbacks.onCupServed?.();
            car.waypointIndex++;
          }
          continue;
        }

        car.waypointIndex++;
        if (car.waypointIndex >= DRIVE_THRU_WAYPOINTS.length) {
          this.city.scene.remove(car.root);
          this.driveThruCars.splice(i, 1);
          continue;
        }
      } else {
        const move = Math.min(dist, car.speed * dt);
        car.root.position.x += (dx / dist) * move;
        car.root.position.z += (dz / dist) * move;
        car.root.rotation.y = Math.atan2(dx, dz);
      }
    }
  }

  private createBusMesh(label: string): THREE.Group {
    const busObj = new THREE.Group();
    const mats = this.city.mats;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 8.2), mats.amberGold);
    hull.position.y = 1.5;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.5, 8.25), mats.pineTeal);
    stripe.position.y = 1.25;
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.75, 6.8), mats.glass);
    win.position.y = 2.0;

    // Front & Both Side "G TIE • GAMERKIE" Bus Banners
    const frontSign = mats.createSignMesh(label, 2.6, 0.65, '#0F766E', '#FEF08A');
    frontSign.position.set(0, 2.48, 4.15);
    const leftSide = mats.createSignMesh('G TIE • GAMERKIE', 6.4, 0.85, '#0F766E', '#FEF08A');
    leftSide.position.set(-1.46, 1.32, 0);
    leftSide.rotation.y = -Math.PI / 2;
    const rightSide = mats.createSignMesh('G TIE • GAMERKIE', 6.4, 0.85, '#0F766E', '#FEF08A');
    rightSide.position.set(1.46, 1.32, 0);
    rightSide.rotation.y = Math.PI / 2;

    busObj.add(hull, stripe, win, frontSign, leftSide, rightSide);
    return busObj;
  }

  private updateCityBuses(dt: number) {
    if (this.city.entities.get('z5_metro_kiosk')?.unlocked) {
      if (!this.downtownBus) {
        this.downtownBus = this.createBusMesh('G TIE BUS');
        this.downtownBus.position.set(-5.5, 0.1, -118);
        this.city.scene.add(this.downtownBus);
        this.downtownBusState = 'approaching';
      }

      const bus = this.downtownBus;
      const stopZ = -52;
      if (this.downtownBusState === 'approaching') {
        bus.position.z += dt * 10;
        if (bus.position.z >= stopZ) {
          bus.position.z = stopZ;
          this.downtownBusState = 'boarding';
          this.downtownBusTimer = 3.5;
          for (let i = 0; i < 4; i++) {
            const col = CUSTOMER_SHIRTS[(i + Math.floor(performance.now())) % CUSTOMER_SHIRTS.length];
            const rig = buildDetailedHumanoid(this.city.mats, { archetype: 'customer', shirtColor: col });
            rig.root.position.set(-8.2, 0, stopZ - 2.0 + i * 1.2);
            this.city.scene.add(rig.root);
            this.busCommuters.push({
              rig,
              target: new THREE.Vector3(-19 + (i % 2) * 2, 0, stopZ - 1.5 + i * 0.9),
              life: 4.8,
              walkCycle: 0,
            });
          }
          const staffed = (this.hiredAreaStaff['staff_metro'] ?? 0) > 0;
          this.callbacks.onSpawnCash(new THREE.Vector3(-12, 0, -52), staffed ? 85 : 35);
        }
      } else if (this.downtownBusState === 'boarding') {
        this.downtownBusTimer -= dt;
        if (this.downtownBusTimer <= 0) this.downtownBusState = 'departing';
      } else if (this.downtownBusState === 'departing') {
        bus.position.z += dt * 10.5;
        if (bus.position.z >= -41) {
          this.downtownBusState = 'cooldown';
          this.downtownBusTimer = 10;
          bus.visible = false;
        }
      } else {
        this.downtownBusTimer -= dt;
        if (this.downtownBusTimer <= 0) {
          bus.position.set(-5.5, 0.1, -120);
          bus.visible = true;
          this.downtownBusState = 'approaching';
        }
      }
    }

    if (this.city.entities.get('z3_south_bus_hub')?.unlocked) {
      if (!this.southBus) {
        this.southBus = this.createBusMesh('G TIE BUS');
        this.southBus.rotation.y = Math.PI / 2;
        this.southBus.position.set(-68, 0.1, 52.2);
        this.city.scene.add(this.southBus);
        this.southBusState = 'approaching';
      }

      const bus = this.southBus;
      const stopX = 0;
      if (this.southBusState === 'approaching') {
        bus.position.x += dt * 10;
        if (bus.position.x >= stopX) {
          bus.position.x = stopX;
          this.southBusState = 'boarding';
          this.southBusTimer = 3.5;
          for (let i = 0; i < 4; i++) {
            const col = CUSTOMER_SHIRTS[(i + 2) % CUSTOMER_SHIRTS.length];
            const rig = buildDetailedHumanoid(this.city.mats, { archetype: 'customer', shirtColor: col });
            rig.root.position.set(-2.4 + i * 1.5, 0, 49.4);
            this.city.scene.add(rig.root);
            this.busCommuters.push({
              rig,
              target: new THREE.Vector3(-3 + i * 2, 0, 43.5),
              life: 4.5,
              walkCycle: 0,
            });
          }
          const staffed = (this.hiredAreaStaff['staff_south_bus_hub'] ?? 0) > 0;
          this.callbacks.onSpawnCash(new THREE.Vector3(0, 0, 48), staffed ? 42 : 18);
        }
      } else if (this.southBusState === 'boarding') {
        this.southBusTimer -= dt;
        if (this.southBusTimer <= 0) this.southBusState = 'departing';
      } else if (this.southBusState === 'departing') {
        bus.position.x += dt * 10.5;
        if (bus.position.x >= 72) {
          this.southBusState = 'cooldown';
          this.southBusTimer = 9;
          bus.visible = false;
        }
      } else {
        this.southBusTimer -= dt;
        if (this.southBusTimer <= 0) {
          bus.position.set(-72, 0.1, 52.2);
          bus.visible = true;
          this.southBusState = 'approaching';
        }
      }
    }

    for (let i = this.busCommuters.length - 1; i >= 0; i--) {
      const c = this.busCommuters[i];
      c.life -= dt;
      const res = this.moveToward(c.rig, c.target, 3.2, dt, c.walkCycle);
      c.walkCycle = res.walkCycle;
      if (c.life <= 0) {
        this.city.scene.remove(c.rig.root);
        this.busCommuters.splice(i, 1);
      }
    }
  }

  // ==================== ZONE 1 & 2 CUSTOMERS (HIGHER FOOTFALL!) ====================

  private getQueueFor(counter: CounterZone) {
    return this.customers
      .filter(
        (c) =>
          c.counter === counter &&
          (c.state === 'to_queue' || c.state === 'queuing' || c.state === 'angry_calling')
      )
      .sort((a, b) => a.queueIndex - b.queueIndex);
  }

  private getQueueSlotPos(counter: CounterZone, index: number): THREE.Vector3 {
    if (counter === 'z1') {
      return new THREE.Vector3(
        Z1_QUEUE_ANCHOR.x + (index % 4) * 1.15,
        0,
        Z1_QUEUE_ANCHOR.z + Math.floor(index / 4) * 1.05
      );
    }
    return new THREE.Vector3(
      Z2_QUEUE_ANCHOR.x + (index % 4) * 1.1,
      0,
      Z2_QUEUE_ANCHOR.z + Math.floor(index / 4) * 1.0
    );
  }

  private spawnCustomer() {
    const cafeUnlocked = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);
    const z1Queue = this.getQueueFor('z1');
    const z2Queue = this.getQueueFor('z2');

    let targetCounter: CounterZone = 'z1';
    if (cafeUnlocked && z2Queue.length < 6 && (z1Queue.length >= 4 || Math.random() > 0.45)) {
      targetCounter = 'z2';
    } else if (z1Queue.length >= 7) {
      return;
    }

    this.customerSpawnCount++;
    const isVip = this.customerSpawnCount % 7 === 0;
    const shirtColor = isVip
      ? CITY_PALETTE.amberGold
      : CUSTOMER_SHIRTS[this.customerSpawnCount % CUSTOMER_SHIRTS.length];
    const rig = buildDetailedHumanoid(this.city.mats, {
      archetype: 'customer',
      shirtColor,
      isVip,
      skinIndex: this.customerSpawnCount,
    });

    const fromLeft = Math.random() > 0.5;
    rig.root.position.set(fromLeft ? -16 : 16, 0, 9.0);

    const heldItem = this.createProductProp('hot_tea');
    heldItem.position.set(0.32, 1.08, 0.35);
    heldItem.visible = false;
    rig.root.add(heldItem);

    const cupsNeeded = isVip ? 2 : Math.random() > 0.62 ? 2 : 1;
    const bubbleMat = this.getBubbleMaterial(
      isVip ? `VIP ${cupsNeeded}x` : `${cupsNeeded}x Order`,
      isVip ? '#FEF08A' : '#FFFFFF',
      '#0F172A'
    );
    const bubbleMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.54), bubbleMat);
    bubbleMesh.position.set(0, 2.78, 0);
    rig.root.add(bubbleMesh);

    const activeQueue = targetCounter === 'z1' ? z1Queue : z2Queue;
    const qIdx = activeQueue.length;
    const id = this.nextId++;

    // Settlement fee strictly between $10 and $100
    const settleCost = isVip
      ? 60 + Math.floor(Math.random() * 41) // $60 - $100 for VIPs
      : 10 + Math.floor(Math.random() * 46); // $10 - $55 for regular guests

    const agent: CustomerAgent = {
      id,
      callId: `cafe_call_${id}`,
      rig,
      heldItem,
      bubbleMesh,
      state: 'to_queue',
      counter: targetCounter,
      queueIndex: qIdx,
      cupsNeeded,
      cupsReceived: 0,
      isVip,
      targetPos: this.getQueueSlotPos(targetCounter, qIdx),
      assignedTable: null,
      drinkTimer: 0,
      waitTimer: 0,
      angryTimer: 0,
      settleCost,
      settledOnce: false,
      walkCycle: 0,
      speed: isVip ? 4.0 : 3.1 + Math.random() * 0.65,
    };

    this.city.scene.add(rig.root);
    this.customers.push(agent);

    if (isVip) {
      this.callbacks.onBanner('VIP CRITIC ARRIVED — SERVE FOR 2.5X TIP!');
    }
    this.emitStaffHud();
  }

  private reflowQueue(counter: CounterZone) {
    const queue = this.getQueueFor(counter);
    queue.forEach((c, idx) => {
      c.queueIndex = idx;
      c.targetPos.copy(this.getQueueSlotPos(counter, idx));
      if (c.state === 'queuing' && c.rig.root.position.distanceTo(c.targetPos) > 0.25) {
        c.state = 'to_queue';
      }
    });
  }

  private deliverToCustomer(
    front: CustomerAgent,
    counter: CounterZone,
    basePrice: number,
    productId: CounterProductId
  ) {
    front.cupsReceived++;
    front.waitTimer = 0;
    if (front.state === 'angry_calling') {
      front.state = 'queuing';
      front.rig.phoneMesh.visible = false;
      front.rig.rightArm.rotation.x = 0;
    }

    front.rig.root.remove(front.heldItem);
    front.heldItem = this.createProductProp(productId);
    front.heldItem.position.set(0.32, 1.08, 0.35);
    front.heldItem.visible = true;
    front.rig.root.add(front.heldItem);

    const remaining = front.cupsNeeded - front.cupsReceived;
    const payout = front.isVip ? Math.round(basePrice * 2.5) : basePrice;
    const cashPos = counter === 'z1' ? Z1_CASH_DROP.clone() : Z2_CASH_DROP.clone();
    const targetPos = front.rig.root.position.clone().add(new THREE.Vector3(0, 1.2, 0));

    if (remaining > 0) {
      front.bubbleMesh.material = this.getBubbleMaterial(
        front.isVip ? `VIP ${remaining}x` : `${remaining}x Left`,
        front.isVip ? '#FEF08A' : '#FFFFFF'
      );
    } else {
      const freeTable = this.findAvailableCleanTable();
      if (freeTable) {
        freeTable.occupiedBy = front.id;
        front.assignedTable = freeTable;
        front.state = 'to_table';
        front.targetPos.copy(freeTable.seatPos);
        front.bubbleMesh.material = this.getBubbleMaterial('10/10 G Tie!', '#DCFCE7', '#166534');
      } else {
        front.state = 'leaving';
        front.targetPos.set(Math.random() > 0.5 ? 19 : -19, 0, 9.2);
        front.bubbleMesh.material = this.getBubbleMaterial('So Fresh!', '#DCFCE7', '#166534');
      }
      this.reflowQueue(counter);
    }

    this.emitStaffHud();
    return { targetPos, cashPos, payout, isVip: front.isVip };
  }

  private findAvailableCleanTable(): TableSlot | null {
    return (
      this.tableSlots.find((slot) => {
        const ent = this.city.entities.get(slot.entityId);
        return Boolean(ent?.unlocked) && slot.occupiedBy === null && !slot.dirty;
      }) ?? null
    );
  }

  private markTableDirty(slot: TableSlot) {
    slot.dirty = true;
    slot.occupiedBy = null;

    if (!slot.dirtyCupMesh) {
      slot.dirtyCupMesh = this.createTrashCupProp();
      slot.dirtyCupMesh.position.copy(slot.cupPos);
      slot.dirtyCupMesh.rotation.z = 0.45;
      this.city.scene.add(slot.dirtyCupMesh);
    } else {
      slot.dirtyCupMesh.visible = true;
    }

    if (!slot.dirtyAlertMesh) {
      slot.dirtyAlertMesh = this.createFlatSignMesh('CLEAN ME', 1.3, 0.48, '#FEE2E2', '#B91C1C');
      slot.dirtyAlertMesh.position.set(slot.cupPos.x, slot.cupPos.y + 0.95, slot.cupPos.z);
      this.city.scene.add(slot.dirtyAlertMesh);
    } else {
      slot.dirtyAlertMesh.visible = true;
    }

    this.emitStaffHud();
  }

  private clearTableDirty(slot: TableSlot, launchToBin: boolean) {
    slot.dirty = false;
    slot.reservedByCleaner = null;

    if (slot.dirtyCupMesh) slot.dirtyCupMesh.visible = false;
    if (slot.dirtyAlertMesh) slot.dirtyAlertMesh.visible = false;

    if (launchToBin) {
      const mesh = this.createTrashCupProp();
      mesh.position.copy(slot.cupPos);
      this.city.scene.add(mesh);
      this.flyingTrash.push({
        mesh,
        start: slot.cupPos.clone(),
        end: TRASH_BIN_POS.clone().add(new THREE.Vector3(0, 1.2, 0)),
        t: 0,
      });
    }

    this.callbacks.onTableCleaned?.();
    this.emitStaffHud();
  }

  public tryCleanNearbyTable(playerPos: THREE.Vector3, dt: number): boolean {
    const nearDirty = this.tableSlots.find(
      (s) => s.dirty && Math.hypot(playerPos.x - s.cupPos.x, playerPos.z - s.cupPos.z) < 2.2
    );
    if (!nearDirty) {
      this.cleanProgress = 0;
      return false;
    }

    this.cleanProgress += dt;
    if (this.cleanProgress >= 0.35) {
      this.cleanProgress = 0;
      this.clearTableDirty(nearDirty, true);
      this.callbacks.onSpawnCash(Z1_CASH_DROP, 2);
      return true;
    }
    return false;
  }

  // ==================== HIREABLE SHOP AI SERVERS (2X DOUBLE COST) ====================

  public getServerCost() {
    return 360 + this.servers.length * 520;
  }

  public getCleanerCost() {
    return 280 + this.cleaners.length * 440;
  }

  public hireServer(): boolean {
    if (this.servers.length >= ROLE_ORDER.length) return false;

    const role = ROLE_ORDER[this.servers.length];
    const rig = this.buildStaffRig(ROLE_TAG[role], 'worker');

    const cafeOpen = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);
    const assignedCounter: CounterZone = role === 'cashier_z2' && cafeOpen ? 'z2' : 'z1';

    const postPos =
      role === 'cashier_z2' && cafeOpen
        ? new THREE.Vector3(-5.5, 0, -11.3)
        : new THREE.Vector3(0.0, 0, 4.65);

    const depositOffsetX =
      role === 'tea_runner' ? -1.4 : role === 'food_runner' ? 1.4 : role === 'cashier_z2' ? -0.7 : 0;
    const depositPos =
      assignedCounter === 'z2'
        ? new THREE.Vector3(-5.5 + depositOffsetX, 0, -11.3)
        : new THREE.Vector3(depositOffsetX, 0, 4.65);

    rig.root.position.set(-2.5 + this.servers.length * 1.4, 0, 3.6);

    const stackAnchor = new THREE.Group();
    stackAnchor.position.set(0, 1.05, 0.55);
    rig.root.add(stackAnchor);

    const isDealer = role === 'cashier_z1' || (role === 'cashier_z2' && cafeOpen);

    this.city.scene.add(rig.root);
    this.servers.push({
      id: this.nextId++,
      role,
      assignedCounter,
      rig,
      stackAnchor,
      carried: [],
      state: isDealer ? 'to_post' : 'to_fetch',
      fetchProduct: 'hot_tea',
      fetchPos: new THREE.Vector3(-4.0, 0, 3.8),
      depositPos,
      postPos,
      timer: 0,
      emptyWaitTimer: 0,
      walkCycle: 0,
      speed: isDealer ? 4.4 : 4.7,
      maxStack: isDealer ? 3 : 4,
    });

    this.callbacks.onBanner(`HIRED ${ROLE_TAG[role]} — ${ROLE_LABELS[role].toUpperCase()}!`);
    this.emitStaffHud();
    return true;
  }

  public hireCleaner(): boolean {
    if (this.cleaners.length >= 3) return false;
    const rig = this.buildStaffRig('G TIE CLEANER', 'cleaner');
    rig.root.position.set(-5.8 + this.cleaners.length * 1.1, 0, 3.8);

    const heldTrash = this.createTrashCupProp();
    heldTrash.position.set(0, 1.05, 0.55);
    heldTrash.visible = false;
    rig.root.add(heldTrash);

    this.city.scene.add(rig.root);
    this.cleaners.push({
      id: this.nextId++,
      rig,
      heldTrash,
      state: 'idle',
      targetTable: null,
      walkCycle: 0,
      speed: 4.9,
    });

    this.callbacks.onBanner(`HIRED G TIE CLEANER #${this.cleaners.length}!`);
    this.emitStaffHud();
    return true;
  }

  // ==================== PER-BUILDING HIRED STAFF, HR MANAGERS & INDOOR HQ ACCOUNTANTS ====================

  public syncAreaWorkers() {
    let spawnedAny = false;

    for (const role of AREA_STAFF_ROLES) {
      // Skip roles managed exclusively by InteractiveBusinessEngine or DefenseWarSystem
      if (role.interactiveBusinessId || role.defenseRole) continue;
      if (!this.city.entities.get(role.entityId)?.unlocked) continue;
      const count = this.hiredAreaStaff[role.id] ?? 0;
      if (count <= 0) continue;

      for (let i = 0; i < count; i++) {
        const key = `${role.id}_${i}`;
        if (this.areaWorkers.some((w) => w.key === key)) continue;

        let ax = role.pointA[0];
        let az = role.pointA[1];
        let bx = role.pointB[0];
        let bz = role.pointB[1];
        let facingY = 0;

        if (role.isAccountant && i < HQ_INDOOR_DESKS.length) {
          ax = HQ_INDOOR_DESKS[i][0];
          az = HQ_INDOOR_DESKS[i][1];
          bx = ax;
          bz = az;
          facingY = Math.PI;
        } else if (i > 0) {
          const offset = (i % 2 === 1 ? 1 : -1) * Math.ceil(i / 2) * 1.35;
          if (Math.abs(ax - bx) > Math.abs(az - bz)) {
            az += offset;
            bz += offset;
          } else {
            ax += offset;
            bx += offset;
          }
        }

        const rig = this.buildStaffRig(role.tag, role.isManager ? 'manager' : 'worker');
        rig.root.position.set(ax, 0, az);
        rig.root.rotation.y = facingY;

        const carriedProp = this.createDeliveryBoxProp(role.boxColor);
        carriedProp.position.set(0, 1.02, 0.56);
        carriedProp.visible = !role.stationary;
        rig.root.add(carriedProp);

        this.city.scene.add(rig.root);
        this.areaWorkers.push({
          key,
          rig,
          carriedProp,
          pointA: new THREE.Vector3(ax, 0, az),
          pointB: new THREE.Vector3(bx, 0, bz),
          goingToB: true,
          pauseTimer: i * 0.4,
          walkCycle: i * 1.1,
          speed: 3.5,
          stationary: Boolean(role.stationary),
          facingY,
        });
        spawnedAny = true;
      }
    }

    if (spawnedAny) this.emitStaffHud();
  }

  public isNearHRDesk(playerPos: THREE.Vector3): boolean {
    const hrUnlocked = Boolean(this.city.entities.get('z2_hr_desk')?.unlocked);
    if (!hrUnlocked) return false;
    return Math.hypot(playerPos.x - 11, playerPos.z - -10) < 3.0;
  }

  private isDealerAtCounter(counter: CounterZone): boolean {
    return this.servers.some(
      (s) =>
        (s.role === 'cashier_z1' || s.role === 'cashier_z2') &&
        s.assignedCounter === counter &&
        s.state === 'at_post'
    );
  }

  private isAnotherRunnerCovering(counter: CounterZone, excludeId: number): boolean {
    return this.servers.some(
      (s) => s.id !== excludeId && s.assignedCounter === counter && s.state === 'covering_counter'
    );
  }

  private pickFetchTargetFor(s: ServerStaffAgent): { productId: CounterProductId; pos: THREE.Vector3 } {
    const icedOpen = Boolean(this.city.entities.get('z2_iced_tea_bar')?.unlocked);
    const burgerOpen = Boolean(this.city.entities.get('z2_pastry_oven')?.unlocked);

    if (s.role === 'food_runner') {
      if (burgerOpen && this.hasCounterSpace(s.assignedCounter, 'pastry') && (!icedOpen || Math.random() > 0.45)) {
        return { productId: 'pastry', pos: new THREE.Vector3(-10.2, 0, -22.0) };
      }
      if (icedOpen && this.hasCounterSpace(s.assignedCounter, 'iced_tea')) {
        return { productId: 'iced_tea', pos: new THREE.Vector3(-10.2, 0, -14.0) };
      }
      return { productId: 'hot_tea', pos: new THREE.Vector3(-2.6, 0, 3.85) };
    }

    if (s.role === 'cashier_z2') {
      if (burgerOpen) return { productId: 'pastry', pos: new THREE.Vector3(-10.2, 0, -20.8) };
      if (icedOpen) return { productId: 'iced_tea', pos: new THREE.Vector3(-10.2, 0, -13.0) };
      return { productId: 'hot_tea', pos: new THREE.Vector3(-3.3, 0, 4.4) };
    }

    if (s.role === 'cashier_z1') {
      if (icedOpen && Math.random() > 0.55) {
        return { productId: 'iced_tea', pos: new THREE.Vector3(-10.5, 0, -15.2) };
      }
      return { productId: 'hot_tea', pos: new THREE.Vector3(-4.0, 0, 4.35) };
    }

    return { productId: 'hot_tea', pos: new THREE.Vector3(-4.9, 0, 3.85) };
  }

  private getDepositSpotFor(s: ServerStaffAgent): { counter: CounterZone; pos: THREE.Vector3 } {
    const cafeOpen = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);

    if (s.role === 'cashier_z2' && cafeOpen) {
      return { counter: 'z2', pos: new THREE.Vector3(-5.5, 0, -11.3) };
    }
    if (s.role === 'food_runner' && cafeOpen && this.hasCounterSpace('z2', s.fetchProduct)) {
      return { counter: 'z2', pos: new THREE.Vector3(-3.9, 0, -11.3) };
    }

    const offsetX =
      s.role === 'tea_runner' ? -1.45 : s.role === 'food_runner' ? 1.45 : s.role === 'cashier_z2' ? -0.75 : 0;
    return { counter: 'z1', pos: new THREE.Vector3(offsetX, 0, 4.65) };
  }

  // ==================== MAIN AI UPDATE LOOP ====================

  public update(dt: number) {
    const step = Math.min(dt, 0.05);

    // Higher Customer Density!
    this.spawnTimer -= step;
    if (this.spawnTimer <= 0) {
      const cafeOpen = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);
      this.spawnTimer = cafeOpen ? 1.6 : 2.3;
      if (this.customers.length < (cafeOpen ? 22 : 12)) {
        this.spawnCustomer();
      }
    }

    this.areaCheckTimer += step;
    if (this.areaCheckTimer >= 1.2) {
      this.areaCheckTimer = 0;
      this.syncAreaWorkers();
    }

    this.updateCustomers(step);
    this.updateServers(step);
    this.updateAreaWorkers(step);
    this.updateVenueVisitors(step);
    this.updateStreetPedestrians(step);
    this.updateDriveThruCars(step);
    this.updateCityBuses(step);
    this.updateCleaners(step);
    this.updateFlyingTrash(step);

    const bob = Math.sin(performance.now() * 0.006) * 0.12;
    this.tableSlots.forEach((s) => {
      if (s.dirty && s.dirtyAlertMesh) {
        s.dirtyAlertMesh.position.y = s.cupPos.y + 0.95 + bob;
      }
    });
  }

  private moveToward(
    rig: HumanoidRig,
    target: THREE.Vector3,
    speed: number,
    dt: number,
    walkCycle: number
  ): { arrived: boolean; walkCycle: number } {
    const dx = target.x - rig.root.position.x;
    const dz = target.z - rig.root.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist < 0.24) {
      rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, 0, dt * 10);
      rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, 0, dt * 10);
      rig.leftArm.rotation.x = THREE.MathUtils.lerp(rig.leftArm.rotation.x, 0, dt * 10);
      rig.rightArm.rotation.x = THREE.MathUtils.lerp(rig.rightArm.rotation.x, 0, dt * 10);
      return { arrived: true, walkCycle };
    }

    const move = Math.min(dist, speed * dt);
    rig.root.position.x += (dx / dist) * move;
    rig.root.position.z += (dz / dist) * move;
    rig.root.rotation.y = Math.atan2(dx, dz);

    const nextCycle = walkCycle + dt * speed * 2.1;
    const swing = Math.sin(nextCycle) * 0.56;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.55;
    rig.rightArm.rotation.x = swing * 0.55;
    return { arrived: false, walkCycle: nextCycle };
  }

  private updateCustomers(dt: number) {
    const activeAngryCount = this.customers.filter((x) => x.state === 'angry_calling').length;

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];

      if (c.state === 'to_queue') {
        const res = this.moveToward(c.rig, c.targetPos, c.speed, dt, c.walkCycle);
        c.walkCycle = res.walkCycle;
        if (res.arrived) {
          c.state = 'queuing';
          c.rig.root.rotation.y = Math.PI;
        }
      } else if (c.state === 'queuing') {
        // Count impatience if front customer gets no service!
        if (c.queueIndex === 0 && !c.settledOnce) {
          c.waitTimer += dt;
          if (c.waitTimer >= 18.0 && activeAngryCount < 2) {
            c.state = 'angry_calling';
            c.angryTimer = 22.0;
            c.rig.phoneMesh.visible = true;
            c.rig.rightArm.rotation.x = -2.35; // Hold phone up to ear!
            c.bubbleMesh.material = this.getBubbleMaterial(
              `CALL! $${c.settleCost}`,
              '#DC2626',
              '#FEF08A'
            );
            this.callbacks.onBanner(
              `ANGRY CUSTOMER CALLING! PAY $${c.settleCost} TO SETTLE OR SERVE NOW!`
            );
            this.emitStaffHud();
          }
        }
      } else if (c.state === 'angry_calling') {
        c.rig.rightArm.rotation.x = -2.35 + Math.sin(performance.now() * 0.015) * 0.12;
        c.angryTimer -= dt;
        if (c.angryTimer <= 0) {
          c.rig.phoneMesh.visible = false;
          c.rig.rightArm.rotation.x = 0;
          c.state = 'leaving';
          c.targetPos.set(Math.random() > 0.5 ? 20 : -20, 0, 9.2);
          c.bubbleMesh.material = this.getBubbleMaterial('BAD REVIEW!', '#7F1D1D', '#FFFFFF');
          this.reflowQueue(c.counter);
          this.callbacks.onAngryTimeout?.(
            Math.max(10, Math.round(c.settleCost * 0.6)),
            c.counter === 'z2' ? 'G Tie Corner Cafe' : 'G Tie Tea Cart'
          );
          this.emitStaffHud();
        }
      } else if (c.state === 'to_table') {
        const res = this.moveToward(c.rig, c.targetPos, c.speed, dt, c.walkCycle);
        c.walkCycle = res.walkCycle;
        if (res.arrived) {
          c.state = 'drinking';
          c.drinkTimer = 5.5;
          c.rig.root.rotation.y = Math.PI;
          c.bubbleMesh.visible = false;
        }
      } else if (c.state === 'drinking') {
        c.drinkTimer -= dt;
        if (c.drinkTimer <= 0) {
          if (c.assignedTable) {
            this.markTableDirty(c.assignedTable);
            this.callbacks.onSpawnCash(c.counter === 'z1' ? Z1_CASH_DROP : Z2_CASH_DROP, c.isVip ? 10 : 3);
            c.assignedTable = null;
          }
          c.heldItem.visible = false;
          c.state = 'leaving';
          c.targetPos.set(Math.random() > 0.5 ? 20 : -20, 0, 9.2);
        }
      } else if (c.state === 'leaving') {
        const res = this.moveToward(c.rig, c.targetPos, c.speed, dt, c.walkCycle);
        c.walkCycle = res.walkCycle;
        if (res.arrived) {
          this.city.scene.remove(c.rig.root);
          this.customers.splice(i, 1);
          this.emitStaffHud();
        }
      }
    }
  }

  private updateServers(dt: number) {
    const cafeOpen = Boolean(this.city.entities.get('z2_cafe_shell')?.unlocked);

    this.servers.forEach((s) => {
      if (s.role === 'cashier_z2' && cafeOpen && s.assignedCounter !== 'z2') {
        s.assignedCounter = 'z2';
        s.postPos.set(-5.5, 0, -11.3);
        s.state = 'to_post';
      }

      const isDealer = s.role === 'cashier_z1' || (s.role === 'cashier_z2' && cafeOpen);
      const hasWaiting = this.customers.some(
        (c) => c.counter === s.assignedCounter && (c.state === 'queuing' || c.state === 'angry_calling')
      );
      const counterStock = this.getCounterStockCount(s.assignedCounter);

      if (isDealer) {
        if (s.state === 'to_post') {
          const res = this.moveToward(s.rig, s.postPos, s.speed, dt, s.walkCycle);
          s.walkCycle = res.walkCycle;
          if (res.arrived) {
            s.state = 'at_post';
            s.rig.root.rotation.y = 0;
            s.timer = 0;
            s.emptyWaitTimer = 0;
          }
        } else if (s.state === 'at_post') {
          s.rig.root.rotation.y = 0;
          if (counterStock > 0 && hasWaiting) {
            s.emptyWaitTimer = 0;
            s.timer += dt;
            if (s.timer >= 0.42) {
              s.timer = 0;
              const served = this.serveFromCounterStock(s.assignedCounter);
              if (served) this.callbacks.onSpawnCash(served.cashPos, served.payout);
            }
          } else if (counterStock === 0) {
            const runnerAlmostHere = this.servers.some(
              (r) =>
                r.id !== s.id &&
                r.state === 'to_deposit' &&
                r.assignedCounter === s.assignedCounter &&
                r.rig.root.position.distanceTo(s.postPos) < 3.5
            );
            if (!runnerAlmostHere) {
              s.emptyWaitTimer += dt;
              if (s.emptyWaitTimer >= 0.9) {
                s.emptyWaitTimer = 0;
                const target = this.pickFetchTargetFor(s);
                s.fetchProduct = target.productId;
                s.fetchPos.copy(target.pos);
                s.state = 'to_fetch';
              }
            }
          }
        } else if (s.state === 'to_fetch') {
          const res = this.moveToward(s.rig, s.fetchPos, s.speed, dt, s.walkCycle);
          s.walkCycle = res.walkCycle;
          if (res.arrived) {
            s.state = 'fetching';
            s.timer = 0;
          }
        } else if (s.state === 'fetching') {
          s.timer += dt;
          if (s.timer >= 0.46) {
            s.timer = 0;
            const prop = this.createProductProp(s.fetchProduct);
            prop.position.y = s.carried.length * PRODUCT_STACK_HEIGHT[s.fetchProduct];
            s.stackAnchor.add(prop);
            s.carried.push({ productId: s.fetchProduct, price: PRODUCT_PRICES[s.fetchProduct], mesh: prop });
            if (s.carried.length >= s.maxStack) {
              s.depositPos.copy(s.postPos);
              s.state = 'to_deposit';
            }
          }
        } else if (s.state === 'to_deposit') {
          const res = this.moveToward(s.rig, s.postPos, s.speed, dt, s.walkCycle);
          s.walkCycle = res.walkCycle;
          if (res.arrived) {
            s.state = 'depositing';
            s.timer = 0;
          }
        } else if (s.state === 'depositing') {
          s.timer += dt;
          if (s.timer >= 0.18) {
            s.timer = 0;
            const top = s.carried[s.carried.length - 1];
            if (top && this.hasCounterSpace(s.assignedCounter, top.productId)) {
              s.carried.pop();
              s.stackAnchor.remove(top.mesh);
              this.placeItemOnCounter(s.assignedCounter, top.productId, top.price);
            } else {
              s.state = 'at_post';
            }
          }
        }
        return;
      }

      const dealerPresent = this.isDealerAtCounter(s.assignedCounter);

      if (s.state === 'covering_counter') {
        if (dealerPresent || counterStock === 0 || !hasWaiting) {
          const nextFetch = this.pickFetchTargetFor(s);
          s.fetchProduct = nextFetch.productId;
          s.fetchPos.copy(nextFetch.pos);
          s.state = s.carried.length > 0 ? 'to_deposit' : 'to_fetch';
          return;
        }
        const coverSpot = s.assignedCounter === 'z2' ? new THREE.Vector3(-5.5, 0, -11.3) : new THREE.Vector3(0, 0, 4.65);
        const res = this.moveToward(s.rig, coverSpot, s.speed, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.rig.root.rotation.y = 0;
          s.timer += dt;
          if (s.timer >= 0.46) {
            s.timer = 0;
            const served = this.serveFromCounterStock(s.assignedCounter);
            if (served) this.callbacks.onSpawnCash(served.cashPos, served.payout);
          }
        }
        return;
      }

      if (
        !dealerPresent &&
        counterStock > 0 &&
        hasWaiting &&
        s.carried.length === 0 &&
        !this.isAnotherRunnerCovering(s.assignedCounter, s.id)
      ) {
        s.state = 'covering_counter';
        s.timer = 0;
        return;
      }

      if (s.state === 'to_fetch') {
        if (!this.hasCounterSpace(s.assignedCounter, s.fetchProduct) && s.carried.length === 0) {
          s.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(s.rig.leftLeg.rotation.x, 0, dt * 8);
          s.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(s.rig.rightLeg.rotation.x, 0, dt * 8);
          return;
        }
        const res = this.moveToward(s.rig, s.fetchPos, s.speed, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.state = 'fetching';
          s.timer = 0;
        }
      } else if (s.state === 'fetching') {
        s.timer += dt;
        if (s.timer >= 0.48) {
          s.timer = 0;
          const prop = this.createProductProp(s.fetchProduct);
          prop.position.y = s.carried.length * PRODUCT_STACK_HEIGHT[s.fetchProduct];
          s.stackAnchor.add(prop);
          s.carried.push({ productId: s.fetchProduct, price: PRODUCT_PRICES[s.fetchProduct], mesh: prop });
          if (s.carried.length >= s.maxStack) {
            const dep = this.getDepositSpotFor(s);
            s.assignedCounter = dep.counter;
            s.depositPos.copy(dep.pos);
            s.state = 'to_deposit';
          }
        }
      } else if (s.state === 'to_deposit') {
        const res = this.moveToward(s.rig, s.depositPos, s.speed, dt, s.walkCycle);
        s.walkCycle = res.walkCycle;
        if (res.arrived) {
          s.state = 'depositing';
          s.timer = 0;
        }
      } else if (s.state === 'depositing') {
        s.timer += dt;
        if (s.timer >= 0.18) {
          s.timer = 0;
          const top = s.carried[s.carried.length - 1];
          if (top && this.hasCounterSpace(s.assignedCounter, top.productId)) {
            s.carried.pop();
            s.stackAnchor.remove(top.mesh);
            this.placeItemOnCounter(s.assignedCounter, top.productId, top.price);
          } else if (s.carried.length === 0) {
            if (
              !this.isDealerAtCounter(s.assignedCounter) &&
              this.getCounterStockCount(s.assignedCounter) > 0 &&
              hasWaiting &&
              !this.isAnotherRunnerCovering(s.assignedCounter, s.id)
            ) {
              s.state = 'covering_counter';
            } else {
              const nextFetch = this.pickFetchTargetFor(s);
              s.fetchProduct = nextFetch.productId;
              s.fetchPos.copy(nextFetch.pos);
              s.state = 'to_fetch';
            }
          }
        }
      }
    });
  }

  private updateAreaWorkers(dt: number) {
    this.areaWorkers.forEach((w) => {
      if (w.stationary) {
        w.rig.root.rotation.y = w.facingY + Math.sin(performance.now() * 0.0025) * 0.22;
        return;
      }

      if (w.pauseTimer > 0) {
        w.pauseTimer -= dt;
        w.rig.leftLeg.rotation.x = THREE.MathUtils.lerp(w.rig.leftLeg.rotation.x, 0, dt * 8);
        w.rig.rightLeg.rotation.x = THREE.MathUtils.lerp(w.rig.rightLeg.rotation.x, 0, dt * 8);
        return;
      }

      const target = w.goingToB ? w.pointB : w.pointA;
      const res = this.moveToward(w.rig, target, w.speed, dt, w.walkCycle);
      w.walkCycle = res.walkCycle;
      if (res.arrived) {
        w.goingToB = !w.goingToB;
        w.carriedProp.visible = w.goingToB;
        w.pauseTimer = 0.75;
      }
    });
  }

  private updateCleaners(dt: number) {
    this.cleaners.forEach((cl, idx) => {
      const restPos = new THREE.Vector3(-6.2 + idx * 1.15, 0, 3.6);

      if (cl.state === 'idle') {
        const dirty = this.tableSlots.find((t) => t.dirty && t.reservedByCleaner === null);
        if (dirty) {
          dirty.reservedByCleaner = cl.id;
          cl.targetTable = dirty;
          cl.state = 'to_table';
        } else {
          const res = this.moveToward(cl.rig, restPos, cl.speed * 0.75, dt, cl.walkCycle);
          cl.walkCycle = res.walkCycle;
        }
      } else if (cl.state === 'to_table') {
        if (!cl.targetTable || !cl.targetTable.dirty) {
          cl.targetTable = null;
          cl.state = 'idle';
          return;
        }
        const res = this.moveToward(cl.rig, cl.targetTable.seatPos, cl.speed, dt, cl.walkCycle);
        cl.walkCycle = res.walkCycle;
        if (res.arrived) {
          this.clearTableDirty(cl.targetTable, false);
          cl.targetTable = null;
          cl.heldTrash.visible = true;
          cl.state = 'to_bin';
        }
      } else if (cl.state === 'to_bin') {
        const binStand = new THREE.Vector3(TRASH_BIN_POS.x + 1.1, 0, TRASH_BIN_POS.z + 1.0);
        const res = this.moveToward(cl.rig, binStand, cl.speed, dt, cl.walkCycle);
        cl.walkCycle = res.walkCycle;
        if (res.arrived) {
          cl.heldTrash.visible = false;
          cl.state = 'idle';
        }
      }
    });
  }

  private updateFlyingTrash(dt: number) {
    for (let i = this.flyingTrash.length - 1; i >= 0; i--) {
      const tr = this.flyingTrash[i];
      tr.t += dt * 3.5;
      const p = Math.min(1, tr.t);
      tr.mesh.position.lerpVectors(tr.start, tr.end, p);
      tr.mesh.position.y += Math.sin(p * Math.PI) * 1.4;
      tr.mesh.rotation.x += dt * 10;
      if (tr.t >= 1) {
        this.city.scene.remove(tr.mesh);
        this.flyingTrash.splice(i, 1);
      }
    }
  }

  public getMiniMapActors(): MiniMapActor[] {
    const out: MiniMapActor[] = [];
    this.customers.forEach((c) => {
      out.push({ x: c.rig.root.position.x, z: c.rig.root.position.z, kind: c.isVip ? 'vip' : 'customer' });
    });
    this.venueVisitors.forEach((v) => {
      out.push({ x: v.rig.root.position.x, z: v.rig.root.position.z, kind: 'public' });
    });
    this.servers.forEach((s) => {
      out.push({ x: s.rig.root.position.x, z: s.rig.root.position.z, kind: 'server' });
    });
    this.areaWorkers.forEach((w) => {
      out.push({ x: w.rig.root.position.x, z: w.rig.root.position.z, kind: 'server' });
    });
    this.cleaners.forEach((cl) => {
      out.push({ x: cl.rig.root.position.x, z: cl.rig.root.position.z, kind: 'cleaner' });
    });
    return out;
  }

  public getSnapshot(): StaffHudSnapshot {
    const nextRole = ROLE_ORDER[this.servers.length];
    return {
      servers: this.servers.length,
      areaWorkers: this.areaWorkers.length,
      cleaners: this.cleaners.length,
      serverCost: this.getServerCost(),
      cleanerCost: this.getCleanerCost(),
      hrDeskUnlocked: Boolean(this.city.entities.get('z2_hr_desk')?.unlocked),
      dirtyTables: this.tableSlots.filter((t) => t.dirty).length,
      waitingCustomers: this.customers.filter((c) => c.state === 'queuing' || c.state === 'angry_calling').length,
      z1CounterStock: this.getCounterStockCount('z1'),
      z2CounterStock: this.getCounterStockCount('z2'),
      maxLaneStack: this.maxStackPerProduct,
      nextServerRoleLabel: nextRole ? ROLE_LABELS[nextRole] : 'All 4 Shop Roles Active',
    };
  }

  public emitStaffHud() {
    const snap = this.getSnapshot();
    const hash = `${snap.servers}_${snap.areaWorkers}_${snap.cleaners}_${snap.hrDeskUnlocked}_${snap.dirtyTables}_${snap.waitingCustomers}_${snap.z1CounterStock}_${snap.z2CounterStock}_${snap.maxLaneStack}`;
    if (hash !== this.lastHudHash) {
      this.lastHudHash = hash;
      this.callbacks.onStaffChange(snap);
    }
  }

  public reset() {
    this.customers.forEach((c) => this.city.scene.remove(c.rig.root));
    this.customers.length = 0;

    this.servers.forEach((s) => this.city.scene.remove(s.rig.root));
    this.servers.length = 0;

    this.areaWorkers.forEach((w) => this.city.scene.remove(w.rig.root));
    this.areaWorkers.length = 0;

    this.venueVisitors.forEach((v) => this.city.scene.remove(v.rig.root));
    this.venueVisitors.length = 0;

    this.driveThruCars.forEach((car) => this.city.scene.remove(car.root));
    this.driveThruCars.length = 0;

    this.busCommuters.forEach((c) => this.city.scene.remove(c.rig.root));
    this.busCommuters.length = 0;

    if (this.downtownBus) {
      this.city.scene.remove(this.downtownBus);
      this.downtownBus = null;
      this.downtownBusState = 'cooldown';
    }
    if (this.southBus) {
      this.city.scene.remove(this.southBus);
      this.southBus = null;
      this.southBusState = 'cooldown';
    }

    this.cleaners.forEach((cl) => this.city.scene.remove(cl.rig.root));
    this.cleaners.length = 0;

    (['z1', 'z2'] as CounterZone[]).forEach((z) => {
      ALL_PRODUCTS.forEach((p) => {
        this.counterStocks[z][p].forEach((it) => this.city.scene.remove(it.mesh));
        this.counterStocks[z][p].length = 0;
      });
    });

    this.tableSlots.forEach((t) => {
      t.occupiedBy = null;
      t.dirty = false;
      t.reservedByCleaner = null;
      if (t.dirtyCupMesh) t.dirtyCupMesh.visible = false;
      if (t.dirtyAlertMesh) t.dirtyAlertMesh.visible = false;
    });

    this.customerSpawnCount = 0;
    this.spawnTimer = 0.8;
    this.lastHudHash = '';
    this.emitStaffHud();
  }
}
