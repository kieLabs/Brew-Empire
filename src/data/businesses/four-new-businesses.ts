export type NewBusinessPrefabType =
  | 'timber_furniture'
  | 'restaurant_lodge'
  | 'city_hospital'
  | 'mega_mall';

export type NewBusinessProductId =
  | 'wood_log'
  | 'wood_chair'
  | 'wood_table'
  | 'rest_thali'
  | 'rest_drink'
  | 'lodge_key'
  | 'med_pack'
  | 'med_tonic'
  | 'med_kit'
  | 'mall_grocery'
  | 'mall_clothes'
  | 'mall_tech'
  | 'mall_toys';

export interface BusinessStationSpec {
  productId: NewBusinessProductId;
  name: string;
  price: number;
  stackHeight: number;
  pickupPos: [number, number]; // World [x, z] where player/runner stands to pick up
  lanePos: [number, number];   // World [x, z] on the display counter where items stack vertically
}

export interface BusinessRestSpot {
  seatPos: [number, number]; // World [x, z] where served guest sits/lies down
  tipAmount: number;
}

export interface InteractiveBusinessSpec {
  id: string;
  name: string;
  shortName: string;
  zone: 2 | 3 | 4;
  entityPos: [number, number, number];
  size: [number, number, number];
  counterStandPos: [number, number]; // World [x, z] behind counter (player/cashier)
  counterHeightY: number;
  queueAnchor: [number, number];     // World [x, z] in front of counter for customers
  spawnEntry: [number, number];      // World [x, z] road/sidewalk spawn entry
  cashDropPos: [number, number];     // World [x, z] green cash pad
  cashierStaffId: string;
  runnerStaffId: string;
  hrStaffId: string;
  stations: BusinessStationSpec[];
  restSpots: BusinessRestSpot[];
}

export interface NewBusinessEntityConfig {
  id: string;
  zone: 2 | 3 | 4;
  label: string;
  prefab: NewBusinessPrefabType;
  cost: number;
  position: [number, number, number];
  size: [number, number, number];
  padOffset: [number, number];
  passiveIncomePerSec: number;
  signText: string;
}

export interface NewBusinessStaffConfig {
  id: string;
  zone: 2 | 3 | 4;
  entityId: string;
  areaName: string;
  roleTitle: string;
  description: string;
  tag: string;
  cost: number;
  maxCount: number;
  incomePerSec: number;
  pointA: [number, number];
  pointB: [number, number];
  boxColor: number;
  stationary?: boolean;
  isManager?: boolean;
  interactiveBusinessId: string;
  interactiveRole: 'cashier' | 'runner' | 'hr';
}

// 4 New Open-Roof Interactive Businesses on Southside & Outer Plazas (Zero Overlap)
export const FOUR_BUSINESS_ENTITIES: NewBusinessEntityConfig[] = [
  {
    id: 'biz_timber_furniture',
    zone: 2,
    label: 'Timber & Furniture Mart',
    prefab: 'timber_furniture',
    cost: 4500,
    position: [-66, 0, 35],
    size: [24, 4.8, 22],
    padOffset: [0, 13.2],
    passiveIncomePerSec: 18,
    signText: 'TIMBER & FURNITURE',
  },
  {
    id: 'biz_restaurant_lodge',
    zone: 3,
    label: 'Grand Restaurant & Lodge',
    prefab: 'restaurant_lodge',
    cost: 11000,
    position: [66, 0, 35],
    size: [24, 4.8, 22],
    padOffset: [0, 13.2],
    passiveIncomePerSec: 45,
    signText: 'RESTAURANT & LODGE',
  },
  {
    id: 'biz_city_hospital',
    zone: 4,
    label: 'City General Hospital',
    prefab: 'city_hospital',
    cost: 45000,
    position: [-26, 0, 72],
    size: [28, 5.2, 22],
    padOffset: [0, 13.2],
    passiveIncomePerSec: 160,
    signText: 'CITY HOSPITAL',
  },
  {
    id: 'biz_mega_mall',
    zone: 4,
    label: 'Multi-Shop Mega Mall',
    prefab: 'mega_mall',
    cost: 85000,
    position: [26, 0, 72],
    size: [32, 5.5, 22],
    padOffset: [0, 13.2],
    passiveIncomePerSec: 290,
    signText: 'MULTI-SHOP MALL',
  },
];

// Dedicated Cashier (Dealer), Stock Runner & Branch HR Manager for each of the 4 businesses
export const FOUR_BUSINESS_STAFF: NewBusinessStaffConfig[] = [
  // ---- 1. TIMBER & FURNITURE ----
  {
    id: 'staff_biz_timber_cashier',
    zone: 2,
    entityId: 'biz_timber_furniture',
    areaName: 'Timber & Furniture Mart',
    roleTitle: 'Showroom Cashier',
    description: 'Sells Wood, Chairs & Tables at counter; self-fetches if empty',
    tag: 'WOOD CASHIER',
    cost: 1400,
    maxCount: 1,
    incomePerSec: 10,
    pointA: [-68.0, 35.4],
    pointB: [-68.0, 35.4],
    boxColor: 0xb45309,
    interactiveBusinessId: 'biz_timber_furniture',
    interactiveRole: 'cashier',
  },
  {
    id: 'staff_biz_timber_runner',
    zone: 2,
    entityId: 'biz_timber_furniture',
    areaName: 'Timber & Furniture Mart',
    roleTitle: 'Carpenter Stock Runner',
    description: 'Stacks Timber Logs, Chairs & Tables + covers counter if Cashier is away',
    tag: 'WOOD RUNNER',
    cost: 1800,
    maxCount: 2,
    incomePerSec: 12,
    pointA: [-74.0, 30.2],
    pointB: [-68.0, 35.4],
    boxColor: 0x92400e,
    interactiveBusinessId: 'biz_timber_furniture',
    interactiveRole: 'runner',
  },
  {
    id: 'staff_biz_timber_hr',
    zone: 2,
    entityId: 'biz_timber_furniture',
    areaName: 'Timber & Furniture Mart',
    roleTitle: 'Timber Branch HR Manager',
    description: 'Supervises workshop & lifts Timber sales speed by +35%',
    tag: 'TIMBER HR',
    cost: 3600,
    maxCount: 1,
    incomePerSec: 24,
    pointA: [-58.5, 31.0],
    pointB: [-58.5, 31.0],
    boxColor: 0xfbbf24,
    stationary: true,
    isManager: true,
    interactiveBusinessId: 'biz_timber_furniture',
    interactiveRole: 'hr',
  },

  // ---- 2. RESTAURANT & LODGE ----
  {
    id: 'staff_biz_lodge_cashier',
    zone: 3,
    entityId: 'biz_restaurant_lodge',
    areaName: 'Grand Restaurant & Lodge',
    roleTitle: 'Reception & Food Cashier',
    description: 'Serves Meals, Drinks & Lodge Keys; self-restocks if counter is empty',
    tag: 'LODGE DEALER',
    cost: 3400,
    maxCount: 1,
    incomePerSec: 26,
    pointA: [62.0, 35.4],
    pointB: [62.0, 35.4],
    boxColor: 0xf59e0b,
    interactiveBusinessId: 'biz_restaurant_lodge',
    interactiveRole: 'cashier',
  },
  {
    id: 'staff_biz_lodge_runner',
    zone: 3,
    entityId: 'biz_restaurant_lodge',
    areaName: 'Grand Restaurant & Lodge',
    roleTitle: 'Kitchen & Room Runner',
    description: 'Carries Hot Meals, Drinks & Lodge Packs onto the counter',
    tag: 'LODGE RUNNER',
    cost: 4200,
    maxCount: 2,
    incomePerSec: 32,
    pointA: [57.5, 30.2],
    pointB: [62.0, 35.4],
    boxColor: 0xfffbeb,
    interactiveBusinessId: 'biz_restaurant_lodge',
    interactiveRole: 'runner',
  },
  {
    id: 'staff_biz_lodge_hr',
    zone: 3,
    entityId: 'biz_restaurant_lodge',
    areaName: 'Grand Restaurant & Lodge',
    roleTitle: 'Hotel & Lodge Manager',
    description: 'Manages restaurant & guest rooms (+35% service & room tips)',
    tag: 'LODGE HR',
    cost: 8500,
    maxCount: 1,
    incomePerSec: 60,
    pointA: [69.5, 31.0],
    pointB: [69.5, 31.0],
    boxColor: 0xfbbf24,
    stationary: true,
    isManager: true,
    interactiveBusinessId: 'biz_restaurant_lodge',
    interactiveRole: 'hr',
  },

  // ---- 3. CITY GENERAL HOSPITAL ----
  {
    id: 'staff_biz_hosp_cashier',
    zone: 4,
    entityId: 'biz_city_hospital',
    areaName: 'City General Hospital',
    roleTitle: 'Head Reception Nurse',
    description: 'Dispenses Medicine, Tonics & Care Kits to queued patients',
    tag: 'HEAD NURSE',
    cost: 12000,
    maxCount: 1,
    incomePerSec: 85,
    pointA: [-31.0, 72.4],
    pointB: [-31.0, 72.4],
    boxColor: 0x38bdf8,
    interactiveBusinessId: 'biz_city_hospital',
    interactiveRole: 'cashier',
  },
  {
    id: 'staff_biz_hosp_runner',
    zone: 4,
    entityId: 'biz_city_hospital',
    areaName: 'City General Hospital',
    roleTitle: 'Pharmacy Stock Nurse',
    description: 'Refills Medicine, Tonics & Scan Kits + covers desk if needed',
    tag: 'MED RUNNER',
    cost: 15000,
    maxCount: 2,
    incomePerSec: 110,
    pointA: [-36.0, 67.2],
    pointB: [-31.0, 72.4],
    boxColor: 0x7dd3fc,
    interactiveBusinessId: 'biz_city_hospital',
    interactiveRole: 'runner',
  },
  {
    id: 'staff_biz_hosp_hr',
    zone: 4,
    entityId: 'biz_city_hospital',
    areaName: 'City General Hospital',
    roleTitle: 'Hospital Chief Director',
    description: 'Oversees wards & boosts Hospital efficiency by +35%',
    tag: 'MED HR',
    cost: 28000,
    maxCount: 1,
    incomePerSec: 185,
    pointA: [-21.0, 68.0],
    pointB: [-21.0, 68.0],
    boxColor: 0xfbbf24,
    stationary: true,
    isManager: true,
    interactiveBusinessId: 'biz_city_hospital',
    interactiveRole: 'hr',
  },

  // ---- 4. MULTI-SHOP MEGA MALL ----
  {
    id: 'staff_biz_mall_cashier',
    zone: 4,
    entityId: 'biz_mega_mall',
    areaName: 'Multi-Shop Mega Mall',
    roleTitle: 'Mega Mall Chief Cashier',
    description: 'Checks out Groceries, Clothes, Electronics & Toys at central desk',
    tag: 'MALL DEALER',
    cost: 22000,
    maxCount: 1,
    incomePerSec: 165,
    pointA: [24.5, 72.4],
    pointB: [24.5, 72.4],
    boxColor: 0x16a34a,
    interactiveBusinessId: 'biz_mega_mall',
    interactiveRole: 'cashier',
  },
  {
    id: 'staff_biz_mall_runner',
    zone: 4,
    entityId: 'biz_mega_mall',
    areaName: 'Multi-Shop Mega Mall',
    roleTitle: 'Multi-Shop Stock Runner',
    description: 'Restocks all 4 Mall shops (Grocery, Fashion, Tech & Toys)',
    tag: 'MALL RUNNER',
    cost: 26000,
    maxCount: 2,
    incomePerSec: 200,
    pointA: [14.5, 67.2],
    pointB: [24.5, 72.4],
    boxColor: 0x38bdf8,
    interactiveBusinessId: 'biz_mega_mall',
    interactiveRole: 'runner',
  },
  {
    id: 'staff_biz_mall_hr',
    zone: 4,
    entityId: 'biz_mega_mall',
    areaName: 'Multi-Shop Mega Mall',
    roleTitle: 'Mall Operations Director',
    description: 'Manages all 4 internal shops & boosts Mall cash by +35%',
    tag: 'MALL HR',
    cost: 48000,
    maxCount: 1,
    incomePerSec: 340,
    pointA: [36.5, 72.4],
    pointB: [36.5, 72.4],
    boxColor: 0xfbbf24,
    stationary: true,
    isManager: true,
    interactiveBusinessId: 'biz_mega_mall',
    interactiveRole: 'hr',
  },
];

// Full Interactive Gameplay Specs (Stations, Vertical Counter Lanes, Queues, Beds/Tables, Cash Pads)
export const INTERACTIVE_BUSINESSES: InteractiveBusinessSpec[] = [
  {
    id: 'biz_timber_furniture',
    name: 'Timber & Furniture Mart',
    shortName: 'Timber',
    zone: 2,
    entityPos: [-66, 0, 35],
    size: [24, 4.8, 22],
    counterStandPos: [-68.0, 35.4],
    counterHeightY: 1.38,
    queueAnchor: [-68.0, 39.2],
    spawnEntry: [-66.0, 49.5],
    cashDropPos: [-60.8, 37.2],
    cashierStaffId: 'staff_biz_timber_cashier',
    runnerStaffId: 'staff_biz_timber_runner',
    hrStaffId: 'staff_biz_timber_hr',
    stations: [
      {
        productId: 'wood_log',
        name: 'Timber Logs',
        price: 16,
        stackHeight: 0.28,
        pickupPos: [-74.0, 30.2],
        lanePos: [-70.6, 37.2],
      },
      {
        productId: 'wood_chair',
        name: 'Oak Chair',
        price: 32,
        stackHeight: 0.36,
        pickupPos: [-68.5, 30.2],
        lanePos: [-68.0, 37.2],
      },
      {
        productId: 'wood_table',
        name: 'Wood Table',
        price: 55,
        stackHeight: 0.32,
        pickupPos: [-63.0, 30.2],
        lanePos: [-65.4, 37.2],
      },
    ],
    restSpots: [
      { seatPos: [-58.5, 34.0], tipAmount: 14 },
      { seatPos: [-58.5, 40.5], tipAmount: 18 },
    ],
  },
  {
    id: 'biz_restaurant_lodge',
    name: 'Grand Restaurant & Lodge',
    shortName: 'Lodge',
    zone: 3,
    entityPos: [66, 0, 35],
    size: [24, 4.8, 22],
    counterStandPos: [62.0, 35.4],
    counterHeightY: 1.38,
    queueAnchor: [62.0, 39.2],
    spawnEntry: [66.0, 49.5],
    cashDropPos: [68.6, 37.2],
    cashierStaffId: 'staff_biz_lodge_cashier',
    runnerStaffId: 'staff_biz_lodge_runner',
    hrStaffId: 'staff_biz_lodge_hr',
    stations: [
      {
        productId: 'rest_thali',
        name: 'Hot Meal',
        price: 28,
        stackHeight: 0.24,
        pickupPos: [57.5, 30.2],
        lanePos: [59.4, 37.2],
      },
      {
        productId: 'rest_drink',
        name: 'Fresh Drink',
        price: 20,
        stackHeight: 0.34,
        pickupPos: [62.2, 30.2],
        lanePos: [62.0, 37.2],
      },
      {
        productId: 'lodge_key',
        name: 'Lodge Room Pack',
        price: 75,
        stackHeight: 0.28,
        pickupPos: [67.0, 30.2],
        lanePos: [64.6, 37.2],
      },
    ],
    restSpots: [
      { seatPos: [57.5, 41.2], tipAmount: 20 }, // Restaurant Dining Table
      { seatPos: [74.2, 28.5], tipAmount: 42 }, // Lodge Room #1
      { seatPos: [74.2, 34.0], tipAmount: 42 }, // Lodge Room #2
      { seatPos: [74.2, 39.5], tipAmount: 42 }, // Lodge Room #3
    ],
  },
  {
    id: 'biz_city_hospital',
    name: 'City General Hospital',
    shortName: 'Hospital',
    zone: 4,
    entityPos: [-26, 0, 72],
    size: [28, 5.2, 22],
    counterStandPos: [-31.0, 72.4],
    counterHeightY: 1.38,
    queueAnchor: [-31.0, 76.2],
    spawnEntry: [-26.0, 86.0],
    cashDropPos: [-24.0, 74.2],
    cashierStaffId: 'staff_biz_hosp_cashier',
    runnerStaffId: 'staff_biz_hosp_runner',
    hrStaffId: 'staff_biz_hosp_hr',
    stations: [
      {
        productId: 'med_pack',
        name: 'Medicine Box',
        price: 65,
        stackHeight: 0.28,
        pickupPos: [-36.0, 67.2],
        lanePos: [-33.6, 74.2],
      },
      {
        productId: 'med_tonic',
        name: 'Health Syrup',
        price: 95,
        stackHeight: 0.34,
        pickupPos: [-31.0, 67.2],
        lanePos: [-31.0, 74.2],
      },
      {
        productId: 'med_kit',
        name: 'Care Kit',
        price: 160,
        stackHeight: 0.3,
        pickupPos: [-26.0, 67.2],
        lanePos: [-28.4, 74.2],
      },
    ],
    restSpots: [
      { seatPos: [-16.5, 65.5], tipAmount: 75 }, // Ward Bed #1
      { seatPos: [-16.5, 71.0], tipAmount: 75 }, // Ward Bed #2
      { seatPos: [-16.5, 76.5], tipAmount: 75 }, // Ward Bed #3
    ],
  },
  {
    id: 'biz_mega_mall',
    name: 'Multi-Shop Mega Mall',
    shortName: 'Mega Mall',
    zone: 4,
    entityPos: [26, 0, 72],
    size: [32, 5.5, 22],
    counterStandPos: [24.5, 72.4],
    counterHeightY: 1.38,
    queueAnchor: [24.5, 76.2],
    spawnEntry: [26.0, 86.0],
    cashDropPos: [33.5, 74.2],
    cashierStaffId: 'staff_biz_mall_cashier',
    runnerStaffId: 'staff_biz_mall_runner',
    hrStaffId: 'staff_biz_mall_hr',
    stations: [
      {
        productId: 'mall_grocery',
        name: 'Grocery Basket',
        price: 80,
        stackHeight: 0.3,
        pickupPos: [14.5, 67.2],
        lanePos: [20.6, 74.2],
      },
      {
        productId: 'mall_clothes',
        name: 'Fashion Box',
        price: 140,
        stackHeight: 0.28,
        pickupPos: [21.8, 67.2],
        lanePos: [23.2, 74.2],
      },
      {
        productId: 'mall_tech',
        name: 'Electronics',
        price: 240,
        stackHeight: 0.28,
        pickupPos: [29.2, 67.2],
        lanePos: [25.8, 74.2],
      },
      {
        productId: 'mall_toys',
        name: 'Toys & Gifts',
        price: 110,
        stackHeight: 0.3,
        pickupPos: [36.5, 67.2],
        lanePos: [28.4, 74.2],
      },
    ],
    restSpots: [
      { seatPos: [14.5, 77.5], tipAmount: 90 },
      { seatPos: [37.5, 77.5], tipAmount: 90 },
    ],
  },
];
