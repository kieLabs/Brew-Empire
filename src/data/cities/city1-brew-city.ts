import {
  FOUR_BUSINESS_ENTITIES,
  FOUR_BUSINESS_STAFF,
  NewBusinessPrefabType,
} from '@/data/businesses/four-new-businesses';

export type ZoneId = 1 | 2 | 3 | 4 | 5 | 6;
export type CityThemeId = 'brew-city' | 'neon-harbor';

export type PrefabType =
  | 'tea_cart'
  | 'serve_counter'
  | 'cash_zone'
  | 'standing_table'
  | 'trash_bin'
  | 'lease_gate'
  | 'cafe_shell'
  | 'iced_tea_bar'
  | 'pastry_oven'
  | 'hr_desk'
  | 'dining_set'
  | 'zone_gate'
  | 'packaging_unit'
  | 'drivethru_window'
  | 'rider_dock'
  | 'hq_office'
  | 'factory_shell'
  | 'bottling_line'
  | 'truck_bay'
  | 'merger_shop'
  | 'metro_kiosk'
  | 'cinema_lounge'
  | 'central_park'
  | 'tech_tower'
  | 'shopping_mall'
  | 'vault_plaza'
  | 'yacht_club'
  | 'city_stadium'
  | 'brew_tower_hq'
  | 'golden_cup'
  | 'airport'
  | 'world_portal'
  | 'police_station'
  | 'army_barracks'
  | 'city_wall_gate'
  | NewBusinessPrefabType;

export interface CityEntityConfig {
  id: string;
  zone: ZoneId;
  label: string;
  prefab: PrefabType;
  cost: number;
  position: [number, number, number];
  size: [number, number, number];
  padOffset?: [number, number];
  rotationY?: number;
  startUnlocked?: boolean;
  passiveIncomePerSec?: number;
  signText?: string;
}

export interface RoadSegment {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  dashesAxis?: 'x' | 'z';
}

export interface AreaStaffConfig {
  id: string;
  zone: ZoneId;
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
  isAccountant?: boolean;
  interactiveBusinessId?: string;
  interactiveRole?: 'cashier' | 'runner' | 'hr';
  defenseRole?: 'guard' | 'police';
}

export const CITY_PALETTE = {
  brewGreen: 0x16a34a,
  brewDark: 0x14532d,
  amberGold: 0xf59e0b,
  goldBright: 0xfbbf24,
  warmCream: 0xfffbeb,
  woodBrown: 0x92400e,
  woodLight: 0xb45309,
  cashGreen: 0x22c55e,
  lockedSlate: 0x94a3b8,
  saleCoral: 0xef4444,
  asphalt: 0x334155,
  sidewalk: 0xcbd5e1,
  parkGrass: 0x4ade80,
  grassDeep: 0x22c55e,
  coastalBlue: 0x38bdf8,
  glassBlue: 0x7dd3fc,
  skyClear: 0xbae6fd,
  steelGrey: 0x64748b,
  darkRoof: 0x1e293b,
  white: 0xffffff,
};

// Always bright sunny daytime — Day/Night/Sunset system completely removed
export const CITY_THEMES: Record<
  CityThemeId,
  { name: string; subtitle: string; sky: number; grass: number; ocean: number }
> = {
  'brew-city': {
    name: 'G Tie City',
    subtitle: 'Gamerkie Present • Sunlit Business Metropolis',
    sky: 0xbae6fd,
    grass: 0x4ade80,
    ocean: 0x38bdf8,
  },
  'neon-harbor': {
    name: 'G Tie Neon Harbor',
    subtitle: 'Gamerkie City 2 • Prestige Edition',
    sky: 0x7dd3fc,
    grass: 0x2dd4bf,
    ocean: 0x0284c7,
  },
};

export const ZONE_CAMERAS: Record<ZoneId, { name: string; target: [number, number, number]; zoom: number }> = {
  1: { name: 'Act 1: G Tie Cart & Front Plaza', target: [0, 0, 14], zoom: 1.1 },
  2: { name: 'Act 2: Cafe, Police & Timber Mart', target: [10, 0, 8], zoom: 1.55 },
  3: { name: 'Act 3: Drive-Thru, HQ & Lodge', target: [0, 0, 18], zoom: 1.75 },
  4: { name: 'Act 4: Factory, Hospital & Mega Mall', target: [0, 0, 62], zoom: 1.9 },
  5: { name: 'Act 5: Downtown & Army Barracks', target: [16, 0, -55], zoom: 2.35 },
  6: { name: 'Act 6: Waterfront, City Wall & Shadow War', target: [45, 0, -45], zoom: 2.75 },
};

export const CITY_ROADS: RoadSegment[] = [
  { id: 'brew_street', x: 30, z: 15, width: 256, depth: 10, dashesAxis: 'x' },
  { id: 'south_promenade_road', x: 0, z: 54, width: 196, depth: 8, dashesAxis: 'x' },
  { id: 'south_outer_ave', x: 0, z: 91, width: 196, depth: 8, dashesAxis: 'x' },
  { id: 'midtown_crossroad', x: 0, z: -36, width: 156, depth: 8, dashesAxis: 'x' },
  { id: 'skyline_drive', x: 0, z: -130, width: 176, depth: 10, dashesAxis: 'x' },
  { id: 'south_west_link', x: -46, z: 34.5, width: 6, depth: 33, dashesAxis: 'z' },
  { id: 'south_east_link', x: 46, z: 34.5, width: 6, depth: 33, dashesAxis: 'z' },
  { id: 'south_center_avenue', x: 0, z: 72.5, width: 6, depth: 31, dashesAxis: 'z' },
  { id: 'south_far_west_link', x: -86, z: 53, width: 6, depth: 70, dashesAxis: 'z' },
  { id: 'south_far_east_link', x: 86, z: 53, width: 6, depth: 70, dashesAxis: 'z' },
  { id: 'grand_ave_west', x: -5.5, z: -82.5, width: 5, depth: 85, dashesAxis: 'z' },
  { id: 'grand_ave_east', x: 5.5, z: -82.5, width: 5, depth: 85, dashesAxis: 'z' },
  { id: 'dt_entry_west', x: -53, z: -9, width: 4.5, depth: 36 },
  { id: 'dt_turn_north', x: -38.5, z: -26, width: 33.5, depth: 4.5 },
  { id: 'dt_pickup_east', x: -24, z: -9, width: 4.5, depth: 36 },
  { id: 'freight_lane', x: 61, z: -11, width: 6, depth: 44, dashesAxis: 'z' },
];

export const AREA_STAFF_ROLES: AreaStaffConfig[] = [
  {
    id: 'staff_security_guard',
    zone: 2,
    entityId: 'z2_cafe_shell',
    areaName: 'G Tie City Security',
    roleTitle: 'Shop Security Guard',
    description: 'Patrols your shops, stops thieves & recovers stolen cash + bounty',
    tag: 'SECURITY',
    cost: 1800,
    maxCount: 4,
    incomePerSec: 6,
    pointA: [-6, 8.5],
    pointB: [6, 8.5],
    boxColor: 0x0f766e,
    defenseRole: 'guard',
  },
  {
    id: 'staff_police_officer',
    zone: 2,
    entityId: 'z2_police_station',
    areaName: 'G Tie Police Station',
    roleTitle: 'G Tie Police Officer',
    description: 'Fast street patrol who chases down Shadow City thieves for $200+ bounty',
    tag: 'POLICE',
    cost: 5500,
    maxCount: 3,
    incomePerSec: 18,
    pointA: [68, 9.0],
    pointB: [20, 9.0],
    boxColor: 0x1d4ed8,
    defenseRole: 'police',
  },
  {
    id: 'staff_south_kiosk',
    zone: 1,
    entityId: 'z1_south_kiosk',
    areaName: 'G Tie Front Chai Kiosk',
    roleTitle: 'Kiosk Tea Server',
    description: 'Serves local shoppers at the Front Street Kiosk',
    tag: 'KIOSK STAFF',
    cost: 560,
    maxCount: 2,
    incomePerSec: 3,
    pointA: [-2.2, 27.6],
    pointB: [2.2, 27.6],
    boxColor: CITY_PALETTE.warmCream,
  },
  {
    id: 'staff_south_garden',
    zone: 2,
    entityId: 'z2_south_garden',
    areaName: 'G Tie Tea Garden',
    roleTitle: 'Garden Pavilion Barista',
    description: 'Serves park visitors across the Tea Garden tables',
    tag: 'GARDEN STAFF',
    cost: 3200,
    maxCount: 2,
    incomePerSec: 12,
    pointA: [-26.0, 31.5],
    pointB: [-22.0, 31.5],
    boxColor: CITY_PALETTE.brewGreen,
  },
  {
    id: 'staff_south_foodcourt',
    zone: 2,
    entityId: 'z2_south_foodcourt',
    areaName: 'G Tie Street Food Court',
    roleTitle: 'Food Court Chef & Server',
    description: 'Cooks snacks & serves the Southside crowd',
    tag: 'COURT STAFF',
    cost: 4800,
    maxCount: 2,
    incomePerSec: 18,
    pointA: [21.5, 32.5],
    pointB: [26.5, 32.5],
    boxColor: CITY_PALETTE.amberGold,
  },
  {
    id: 'staff_z2_hr',
    zone: 2,
    entityId: 'z2_hr_desk',
    areaName: 'G Tie Corner Cafe',
    roleTitle: 'Cafe & Plaza HR Manager',
    description: 'Boosts Zone 1 & Zone 2 branch efficiency to 100%',
    tag: 'CAFE HR',
    cost: 8400,
    maxCount: 1,
    incomePerSec: 22,
    pointA: [11.0, -11.5],
    pointB: [11.0, -11.5],
    boxColor: CITY_PALETTE.goldBright,
    stationary: true,
    isManager: true,
  },
  {
    id: 'staff_packaging',
    zone: 3,
    entityId: 'z3_packaging_unit',
    areaName: 'G Tie Box Packer',
    roleTitle: 'Box Packing Staff',
    description: 'Packs tea & burger combos for takeaway boxes',
    tag: 'PACK STAFF',
    cost: 9600,
    maxCount: 2,
    incomePerSec: 24,
    pointA: [-19.5, -17.5],
    pointB: [-19.5, -13.5],
    boxColor: CITY_PALETTE.amberGold,
  },
  {
    id: 'staff_drivethru',
    zone: 3,
    entityId: 'z3_drivethru_window',
    areaName: 'G Tie Drive-Thru',
    roleTitle: 'Drive-Thru Attendant',
    description: 'Hands orders to cars & speeds up Drive-Thru lane',
    tag: 'DRIVE STAFF',
    cost: 13600,
    maxCount: 2,
    incomePerSec: 36,
    pointA: [-19.5, -10.0],
    pointB: [-19.5, -6.4],
    boxColor: CITY_PALETTE.amberGold,
  },
  {
    id: 'staff_delivery',
    zone: 3,
    entityId: 'z3_rider_dock',
    areaName: 'G Tie Delivery Dock',
    roleTitle: 'Delivery Box Loader',
    description: 'Loads outgoing boxes for city delivery scooters',
    tag: 'DELIVERY',
    cost: 17000,
    maxCount: 2,
    incomePerSec: 48,
    pointA: [-31.0, 3.0],
    pointB: [-44.0, 3.0],
    boxColor: CITY_PALETTE.brewGreen,
  },
  {
    id: 'staff_south_bus_hub',
    zone: 3,
    entityId: 'z3_south_bus_hub',
    areaName: 'G Tie South Bus Hub',
    roleTitle: 'Bus Hub Commuter Server',
    description: 'Serves local travelers at the Frontside Bus Hub',
    tag: 'HUB STAFF',
    cost: 19000,
    maxCount: 2,
    incomePerSec: 55,
    pointA: [-3.5, 43.0],
    pointB: [3.5, 43.0],
    boxColor: CITY_PALETTE.warmCream,
  },
  {
    id: 'staff_hq_accountant',
    zone: 3,
    entityId: 'z3_hq_office',
    areaName: 'G Tie Headquarters (HQ)',
    roleTitle: 'HQ Finance Accountant',
    description: 'Works inside G Tie HQ desks (+8% global efficiency each)',
    tag: 'HQ FINANCE',
    cost: 24000,
    maxCount: 4,
    incomePerSec: 65,
    pointA: [-42.5, -14.25],
    pointB: [-42.5, -14.25],
    boxColor: CITY_PALETTE.cashGreen,
    stationary: true,
    isManager: true,
    isAccountant: true,
  },
  {
    id: 'staff_z3_hr',
    zone: 3,
    entityId: 'z3_hq_office',
    areaName: 'G Tie Headquarters (HQ)',
    roleTitle: 'West Wing HR Director',
    description: 'Runs HQ command desk & brings Zone 3 to 100% efficiency',
    tag: 'HR DIRECTOR',
    cost: 36000,
    maxCount: 1,
    incomePerSec: 95,
    pointA: [-34.3, -12.8],
    pointB: [-34.3, -12.8],
    boxColor: CITY_PALETTE.goldBright,
    stationary: true,
    isManager: true,
  },
  {
    id: 'staff_factory_floor',
    zone: 4,
    entityId: 'z4_factory_shell',
    areaName: 'G Tie Grand Factory',
    roleTitle: 'Factory Floor Technician',
    description: 'Operates main tea brewing vats & quality control',
    tag: 'FACTORY',
    cost: 48000,
    maxCount: 2,
    incomePerSec: 120,
    pointA: [26.0, -16.5],
    pointB: [38.0, -16.5],
    boxColor: CITY_PALETTE.brewGreen,
  },
  {
    id: 'staff_bottling',
    zone: 4,
    entityId: 'z4_bottling_line',
    areaName: 'G Tie Bottling Line',
    roleTitle: 'Bottling Belt Operator',
    description: 'Packages bottled iced tea crates along the conveyor',
    tag: 'BOTTLING',
    cost: 68000,
    maxCount: 2,
    incomePerSec: 175,
    pointA: [30.0, -24.5],
    pointB: [45.0, -24.5],
    boxColor: CITY_PALETTE.glassBlue,
  },
  {
    id: 'staff_truck_1',
    zone: 4,
    entityId: 'z4_truck_bay_1',
    areaName: 'Cargo Truck Bay #1',
    roleTitle: 'Bay #1 Crate Loader',
    description: 'Loads wholesale tea crates onto Freight Truck #1',
    tag: 'TRUCK #1',
    cost: 88000,
    maxCount: 2,
    incomePerSec: 230,
    pointA: [48.0, -20.0],
    pointB: [53.2, -16.5],
    boxColor: CITY_PALETTE.goldBright,
  },
  {
    id: 'staff_truck_2',
    zone: 4,
    entityId: 'z4_truck_bay_2',
    areaName: 'Cargo Truck Bay #2',
    roleTitle: 'Bay #2 Crate Loader',
    description: 'Loads city export crates onto Freight Truck #2',
    tag: 'TRUCK #2',
    cost: 116000,
    maxCount: 2,
    incomePerSec: 310,
    pointA: [48.0, -7.0],
    pointB: [53.2, -3.5],
    boxColor: CITY_PALETTE.goldBright,
  },
  {
    id: 'staff_bakery',
    zone: 4,
    entityId: 'z4_bakery_merger',
    areaName: 'G Tie Artisan Bakery',
    roleTitle: 'Bakery Counter Server',
    description: 'Serves fresh breads & tea to local Bakery walk-ins',
    tag: 'BAKERY',
    cost: 96000,
    maxCount: 2,
    incomePerSec: 260,
    pointA: [22.5, -5.4],
    pointB: [27.5, -5.4],
    boxColor: CITY_PALETTE.amberGold,
  },
  {
    id: 'staff_roastery',
    zone: 4,
    entityId: 'z4_roastery_merger',
    areaName: 'G Tie Roastery',
    roleTitle: 'Roastery Master Barista',
    description: 'Brews artisan blends for local Roastery guests',
    tag: 'ROASTERY',
    cost: 130000,
    maxCount: 2,
    incomePerSec: 360,
    pointA: [36.5, -5.4],
    pointB: [41.5, -5.4],
    boxColor: CITY_PALETTE.woodLight,
  },
  {
    id: 'staff_z4_hr',
    zone: 4,
    entityId: 'z4_factory_shell',
    areaName: 'Industrial District',
    roleTitle: 'Factory HR Manager',
    description: 'Brings all Zone 4 Factory & Partner shops to 100%',
    tag: 'FACTORY HR',
    cost: 190000,
    maxCount: 1,
    incomePerSec: 450,
    pointA: [25.0, -15.5],
    pointB: [25.0, -15.5],
    boxColor: CITY_PALETTE.goldBright,
    stationary: true,
    isManager: true,
  },
  {
    id: 'staff_metro',
    zone: 5,
    entityId: 'z5_metro_kiosk',
    areaName: 'G Tie Bus & Metro Stand',
    roleTitle: 'Bus Stand Server',
    description: 'Serves rush-hour commuter bus waves',
    tag: 'BUS STAFF',
    cost: 280000,
    maxCount: 2,
    incomePerSec: 720,
    pointA: [-26.0, -54.0],
    pointB: [-26.0, -49.5],
    boxColor: CITY_PALETTE.warmCream,
  },
  {
    id: 'staff_cinema',
    zone: 5,
    entityId: 'z5_cinema_lounge',
    areaName: 'G Tie Grand Cinema',
    roleTitle: 'Cinema Snack Attendant',
    description: 'Sells tea combos & snacks to moviegoers',
    tag: 'CINEMA',
    cost: 480000,
    maxCount: 2,
    incomePerSec: 1200,
    pointA: [19.5, -56.0],
    pointB: [19.5, -50.5],
    boxColor: CITY_PALETTE.amberGold,
  },
  {
    id: 'staff_park',
    zone: 5,
    entityId: 'z5_central_park',
    areaName: 'G Tie Central Park',
    roleTitle: 'Park Pavilion Barista',
    description: 'Serves strolling public crowds in Central Park',
    tag: 'PARK STAFF',
    cost: 700000,
    maxCount: 2,
    incomePerSec: 1850,
    pointA: [-32.0, -82.5],
    pointB: [-28.0, -82.5],
    boxColor: CITY_PALETTE.brewGreen,
  },
  {
    id: 'staff_tech_tower',
    zone: 5,
    entityId: 'z5_tech_tower',
    areaName: 'G Tie Tech Tower',
    roleTitle: 'Corporate Lounge Barista',
    description: 'Serves office workers in the Tech Tower lobby',
    tag: 'TECH CAFE',
    cost: 1040000,
    maxCount: 2,
    incomePerSec: 2700,
    pointA: [22.0, -78.0],
    pointB: [27.0, -78.0],
    boxColor: CITY_PALETTE.glassBlue,
  },
  {
    id: 'staff_mall',
    zone: 5,
    entityId: 'z5_shopping_mall',
    areaName: 'G Tie Downtown Mall',
    roleTitle: 'Mall Food Court Staff',
    description: 'Operates dual cash counters inside G Tie Mall',
    tag: 'MALL STAFF',
    cost: 1500000,
    maxCount: 3,
    incomePerSec: 3900,
    pointA: [-40.0, -114.5],
    pointB: [-24.0, -114.5],
    boxColor: CITY_PALETTE.brewGreen,
  },
  {
    id: 'staff_vault',
    zone: 5,
    entityId: 'z5_vault_plaza',
    areaName: 'G Tie Central Vault',
    roleTitle: 'Vault Chief Auditor',
    description: 'Processes city-wide cash reserves at Vault Plaza',
    tag: 'VAULT',
    cost: 2100000,
    maxCount: 2,
    incomePerSec: 5600,
    pointA: [23.5, -113.0],
    pointB: [23.5, -107.0],
    boxColor: CITY_PALETTE.goldBright,
  },
  {
    id: 'staff_z5_hr',
    zone: 5,
    entityId: 'z5_shopping_mall',
    areaName: 'Downtown District',
    roleTitle: 'Downtown HR Manager',
    description: 'Brings all Zone 5 Downtown venues to 100% efficiency',
    tag: 'CITY HR',
    cost: 2900000,
    maxCount: 1,
    incomePerSec: 7200,
    pointA: [-18.5, -114.5],
    pointB: [-18.5, -114.5],
    boxColor: CITY_PALETTE.goldBright,
    stationary: true,
    isManager: true,
  },
  {
    id: 'staff_yacht',
    zone: 6,
    entityId: 'z6_yacht_club',
    areaName: 'G Tie Yacht Club',
    roleTitle: 'Yacht Club Steward',
    description: 'Serves luxury VIP guests at the Harbor lounge',
    tag: 'YACHT',
    cost: 4400000,
    maxCount: 2,
    incomePerSec: 11500,
    pointA: [-65.0, -158.0],
    pointB: [-59.0, -158.0],
    boxColor: CITY_PALETTE.warmCream,
  },
  {
    id: 'staff_stadium',
    zone: 6,
    entityId: 'z6_city_stadium',
    areaName: 'G Tie City Stadium',
    roleTitle: 'Stadium Concession Staff',
    description: 'Serves match-day stadium fans at G Tie Arena',
    tag: 'STADIUM',
    cost: 7600000,
    maxCount: 2,
    incomePerSec: 21000,
    pointA: [-31.0, -151.5],
    pointB: [-25.0, -151.5],
    boxColor: CITY_PALETTE.amberGold,
  },
  {
    id: 'staff_airport',
    zone: 6,
    entityId: 'z6_airport',
    areaName: 'G Tie Airport',
    roleTitle: 'Airport Lounge Barista',
    description: 'Serves international flyers at G Tie Airport Lounge',
    tag: 'AIRPORT',
    cost: 13600000,
    maxCount: 2,
    incomePerSec: 38000,
    pointA: [28.0, -156.5],
    pointB: [36.0, -156.5],
    boxColor: CITY_PALETTE.warmCream,
  },
  {
    id: 'staff_city_hall',
    zone: 6,
    entityId: 'z6_brew_tower_hq',
    areaName: 'G Tie City Hall & Tower',
    roleTitle: 'Chief Empire Executive',
    description: 'Manages G Tie City Tower HQ & boosts Zone 6 to 100%',
    tag: 'CHIEF CEO',
    cost: 24000000,
    maxCount: 2,
    incomePerSec: 75000,
    pointA: [-6.5, -155.0],
    pointB: [6.5, -155.0],
    boxColor: CITY_PALETTE.goldBright,
    isManager: true,
  },
  ...FOUR_BUSINESS_STAFF,
];

export const CITY_1_ENTITIES: CityEntityConfig[] = [
  { id: 'z1_tea_cart', zone: 1, label: 'G Tie Tea Cart', prefab: 'tea_cart', cost: 0, position: [-4, 0, 2], size: [3.6, 2.7, 2.2], startUnlocked: true, signText: 'G TIE CART' },
  { id: 'z1_serve_counter', zone: 1, label: 'G Tie Front Counter', prefab: 'serve_counter', cost: 0, position: [0, 0, 6], size: [4.2, 1.1, 1.2], startUnlocked: true },
  { id: 'z1_cash_zone', zone: 1, label: 'Cash Pad', prefab: 'cash_zone', cost: 0, position: [3.8, 0, 5.5], size: [2, 0.2, 2], startUnlocked: true },
  { id: 'z1_trash_bin', zone: 1, label: 'Trash Bin', prefab: 'trash_bin', cost: 0, position: [-7, 0, 2], size: [1, 1.2, 1], startUnlocked: true },
  { id: 'z1_table_1', zone: 1, label: 'G Tie Table #1', prefab: 'standing_table', cost: 150, position: [-7.5, 0, 6], size: [1.6, 1.1, 1.6] },
  { id: 'z1_table_2', zone: 1, label: 'G Tie Table #2', prefab: 'standing_table', cost: 440, position: [7.5, 0, 6], size: [1.6, 1.1, 1.6] },
  { id: 'z1_south_kiosk', zone: 1, label: 'G Tie Front Chai Kiosk', prefab: 'merger_shop', cost: 1100, position: [0, 0, 29], size: [10, 4.0, 8], padOffset: [0, -6.5], passiveIncomePerSec: 4, signText: 'G TIE CHAI KIOSK' },
  { id: 'z1_lease_gate', zone: 1, label: 'Lease G Tie Cafe', prefab: 'lease_gate', cost: 4400, position: [0, 0, -3.5], size: [5, 2.5, 1.5], signText: 'OPEN G TIE CAFE' },

  { id: 'z2_cafe_shell', zone: 2, label: 'G Tie Corner Cafe', prefab: 'cafe_shell', cost: 6000, position: [0, 0, -18], size: [32, 4.5, 28], padOffset: [0, 14.5], signText: 'G TIE CORNER CAFE' },
  { id: 'z2_iced_tea_bar', zone: 2, label: 'G Tie Iced Tea Bar', prefab: 'iced_tea_bar', cost: 3000, position: [-12, 0, -14], size: [2.6, 2.1, 2.6], signText: 'G TIE ICED TEA' },
  { id: 'z2_dining_1', zone: 2, label: 'Indoor Dining Wing A', prefab: 'dining_set', cost: 4400, position: [1, 0, -16], size: [11, 1.1, 5] },
  { id: 'z2_pastry_oven', zone: 2, label: 'Burger & Snack Grill', prefab: 'pastry_oven', cost: 6800, position: [-12, 0, -22], size: [2.6, 2.2, 2.6], signText: 'G TIE BURGER GRILL' },
  { id: 'z2_hr_desk', zone: 2, label: 'Cafe HR Manager Desk', prefab: 'hr_desk', cost: 8400, position: [11, 0, -10], size: [3.2, 1.3, 2], signText: 'G TIE HR MANAGER' },
  { id: 'z2_dining_2', zone: 2, label: 'Indoor Dining Wing B', prefab: 'dining_set', cost: 9600, position: [1, 0, -24], size: [11, 1.1, 5] },
  { id: 'z2_police_station', zone: 2, label: 'G Tie Police Station', prefab: 'police_station', cost: 12000, position: [75, 0, 2], size: [14, 4.4, 10], padOffset: [0, 7.2], passiveIncomePerSec: 12, signText: 'G TIE POLICE' },
  { id: 'z2_south_garden', zone: 2, label: 'G Tie Tea Garden', prefab: 'central_park', cost: 12400, position: [-24, 0, 34], size: [20, 4.5, 16], padOffset: [0, -10.5], passiveIncomePerSec: 14, signText: 'G TIE TEA GARDEN' },
  { id: 'z2_south_foodcourt', zone: 2, label: 'G Tie Street Food Court', prefab: 'merger_shop', cost: 17600, position: [24, 0, 34], size: [14, 4.2, 10], padOffset: [0, -7.5], passiveIncomePerSec: 22, signText: 'G TIE FOOD COURT' },

  { id: 'z3_packaging_unit', zone: 3, label: 'G Tie Box Packer', prefab: 'packaging_unit', cost: 30000, position: [-19.5, 0, -16], size: [3.2, 2.2, 4.5], passiveIncomePerSec: 28, signText: 'G TIE BOX PACKER' },
  { id: 'z3_drivethru_window', zone: 3, label: 'G Tie Drive-Thru', prefab: 'drivethru_window', cost: 48000, position: [-19.5, 0, -8], size: [3.2, 3.2, 4.5], passiveIncomePerSec: 46, signText: 'G TIE DRIVE-THRU' },
  { id: 'z3_rider_dock', zone: 3, label: 'G Tie Delivery Dock', prefab: 'rider_dock', cost: 68000, position: [-38.5, 0, 3], size: [16, 2.8, 5], passiveIncomePerSec: 68, signText: 'G TIE DELIVERY' },
  { id: 'z3_south_bus_hub', zone: 3, label: 'G Tie South Bus Hub', prefab: 'metro_kiosk', cost: 84000, position: [0, 0, 44], size: [16, 5.2, 10], padOffset: [0, -7.5], passiveIncomePerSec: 85, signText: 'G TIE BUS HUB' },
  { id: 'z3_hq_office', zone: 3, label: 'G Tie Headquarters (HQ)', prefab: 'hq_office', cost: 110000, position: [-38.5, 0, -12], size: [14, 4.2, 12], padOffset: [0, 8], passiveIncomePerSec: 115, signText: 'G TIE HEADQUARTERS' },

  { id: 'z4_factory_shell', zone: 4, label: 'G Tie Grand Factory', prefab: 'factory_shell', cost: 190000, position: [36, 0, -21], size: [36, 5.5, 18], padOffset: [-19, 4], passiveIncomePerSec: 190, signText: 'G TIE GRAND FACTORY' },
  { id: 'z4_bottling_line', zone: 4, label: 'G Tie Bottling Line', prefab: 'bottling_line', cost: 290000, position: [36, 0, -22], size: [28, 3.8, 4.5], passiveIncomePerSec: 290 },
  { id: 'z4_bakery_merger', zone: 4, label: 'G Tie Artisan Bakery', prefab: 'merger_shop', cost: 380000, position: [25, 0, -4], size: [10, 4.2, 8], padOffset: [0, 6], passiveIncomePerSec: 390, signText: 'G TIE BAKERY' },
  { id: 'z4_truck_bay_1', zone: 4, label: 'Cargo Truck Bay #1', prefab: 'truck_bay', cost: 480000, position: [56, 0, -17], size: [4.5, 4, 9], padOffset: [-4, 0], passiveIncomePerSec: 490 },
  { id: 'z4_roastery_merger', zone: 4, label: 'G Tie Roastery', prefab: 'merger_shop', cost: 620000, position: [39, 0, -4], size: [10, 4.2, 8], padOffset: [0, 6], passiveIncomePerSec: 640, signText: 'G TIE ROASTERY' },
  { id: 'z4_truck_bay_2', zone: 4, label: 'Cargo Truck Bay #2', prefab: 'truck_bay', cost: 760000, position: [56, 0, -4], size: [4.5, 4, 9], padOffset: [-4, 0], passiveIncomePerSec: 790 },

  { id: 'z5_army_barracks', zone: 5, label: 'G Tie Army Barracks & Armory', prefab: 'army_barracks', cost: 900000, position: [76, 0, -20], size: [16, 4.8, 14], padOffset: [0, 9.5], passiveIncomePerSec: 950, signText: 'G TIE ARMY BARRACKS' },
  { id: 'z5_metro_kiosk', zone: 5, label: 'G Tie Bus & Metro Stand', prefab: 'metro_kiosk', cost: 1300000, position: [-24, 0, -52], size: [20, 6, 16], padOffset: [12.5, 0], passiveIncomePerSec: 1250, signText: 'G TIE BUS STAND' },
  { id: 'z5_cinema_lounge', zone: 5, label: 'G Tie Grand Cinema', prefab: 'cinema_lounge', cost: 2300000, position: [26, 0, -53], size: [24, 10, 18], padOffset: [-14.5, 0], passiveIncomePerSec: 2150, signText: 'G TIE GRAND CINEMA' },
  { id: 'z5_central_park', zone: 5, label: 'G Tie Central Park', prefab: 'central_park', cost: 3500000, position: [-30, 0, -80], size: [32, 5, 24], padOffset: [18.5, 0], passiveIncomePerSec: 3250, signText: 'G TIE CENTRAL PARK' },
  { id: 'z5_tech_tower', zone: 5, label: 'G Tie Tech Tower', prefab: 'tech_tower', cost: 5200000, position: [28, 0, -81], size: [26, 22, 22], padOffset: [-15.5, 0], passiveIncomePerSec: 4900, signText: 'G TIE TECH TOWER' },
  { id: 'z5_shopping_mall', zone: 5, label: 'G Tie Downtown Mall', prefab: 'shopping_mall', cost: 7600000, position: [-32, 0, -110], size: [36, 12, 20], padOffset: [20.5, 0], passiveIncomePerSec: 7200, signText: 'G TIE DOWNTOWN MALL' },
  { id: 'z5_vault_plaza', zone: 5, label: 'G Tie Central Vault', prefab: 'vault_plaza', cost: 10800000, position: [28, 0, -110], size: [24, 9, 18], padOffset: [-14.5, 0], passiveIncomePerSec: 10500, signText: 'G TIE CENTRAL VAULT' },

  { id: 'z6_yacht_club', zone: 6, label: 'G Tie Yacht Club', prefab: 'yacht_club', cost: 20000000, position: [-58, 0, -158], size: [28, 8, 24], padOffset: [6, 17], passiveIncomePerSec: 18500, signText: 'G TIE YACHT CLUB' },
  { id: 'z6_city_stadium', zone: 6, label: 'G Tie City Stadium', prefab: 'city_stadium', cost: 36000000, position: [-28, 0, -158], size: [24, 12, 24], padOffset: [0, 17], passiveIncomePerSec: 34000, signText: 'G TIE ARENA' },
  { id: 'z6_airport', zone: 6, label: 'G Tie International Airport', prefab: 'airport', cost: 64000000, position: [40, 0, -158], size: [42, 11, 24], padOffset: [-10, 17], passiveIncomePerSec: 62000, signText: 'G TIE AIRPORT' },
  { id: 'z6_brew_tower_hq', zone: 6, label: 'G Tie City Hall & Tower', prefab: 'brew_tower_hq', cost: 130000000, position: [0, 0, -160], size: [26, 38, 26], padOffset: [0, 19], passiveIncomePerSec: 125000, signText: 'G TIE CITY HALL' },
  { id: 'z6_city_wall_gate', zone: 6, label: 'G Tie City Wall & War Gate', prefab: 'city_wall_gate', cost: 160000000, position: [96, 0, 15], size: [4, 7.5, 14], padOffset: [-5.5, -9], passiveIncomePerSec: 180000, signText: 'G TIE FORTRESS GATE' },
  { id: 'z6_golden_cup', zone: 6, label: 'G Tie Golden Monument', prefab: 'golden_cup', cost: 0, position: [0, 0, -139], size: [6, 9, 6], signText: 'G TIE • GAMERKIE' },
  { id: 'z6_world_portal', zone: 6, label: 'World Map Terminal', prefab: 'world_portal', cost: 0, position: [68, 0, -142], size: [8, 6, 4], signText: 'G TIE CITY 2' },

  ...FOUR_BUSINESS_ENTITIES,
];
