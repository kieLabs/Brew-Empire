import {
  AREA_STAFF_ROLES,
  AreaStaffConfig,
  CITY_1_ENTITIES,
  CityThemeId,
  ZoneId,
} from '@/data/cities/city1-brew-city';
import { SCOOTER_COST } from '@/engine/save/SaveManager';
import { WeaponTier } from '@/engine/city/HumanoidBuilder';

export { SCOOTER_COST };
export type AreaStaffKey = string;
export type AreaStaffDef = AreaStaffConfig;

export interface AngryCustomerCall {
  id: string;
  source: 'cafe' | 'biz';
  locationLabel: string;
  settleCost: number; // $10 - $100
  secondsLeft: number;
  x: number;
  z: number;
}

export interface ArmyWeaponSpec {
  tier: WeaponTier;
  name: string;
  description: string;
  cost: number;
  damage: number;
  range: number;
}

export const ARMY_WEAPONS: ArmyWeaponSpec[] = [
  { tier: 0, name: 'Unarmed', description: 'Basic street defense', cost: 0, damage: 6, range: 2.5 },
  { tier: 1, name: 'Steel Sword', description: 'Sharp low-poly blade for Hero & Army', cost: 25000, damage: 18, range: 3.4 },
  { tier: 2, name: 'Sword & Pine Shield', description: 'Adds G Tie Shield (+45% durability)', cost: 90000, damage: 30, range: 3.6 },
  { tier: 3, name: 'Arcade Blaster Pistol', description: 'Ranged energy bolts against thieves & enemies', cost: 320000, damage: 48, range: 9.5 },
  { tier: 4, name: 'Tactical Heavy Rifle', description: 'Rapid ranged fire + Steel Chest Armor', cost: 1400000, damage: 82, range: 13.0 },
  { tier: 5, name: 'Golden Empire Rifle & Shield', description: 'Ultimate G Tie War Gear to defeat Shadow Boss', cost: 6500000, damage: 145, range: 15.5 },
];

export const MAX_ARMY_SQUAD = 12;
export const MAX_ARMY_ARMOR = 5;
export const FINAL_WAR_REWARD = 5_000_000_000; // $5 Billion Grand Jackpot!

export function getArmySoldierCost(currentCount: number): number {
  return Math.round(28000 * Math.pow(1.82, currentCount));
}

export function getArmyArmorCost(currentLevel: number): number {
  return Math.round(60000 * Math.pow(2.4, currentLevel));
}

export interface MissionDef {
  id: string;
  title: string;
  statKey: keyof MissionStats;
  target: number;
  cashReward: number;
  starReward: number;
}

export interface MissionStats {
  cupsServed: number;
  tablesCleaned: number;
  buildingsUnlocked: number;
  staffHired: number;
  cashEarned: number;
  thievesCaught: number;
  angrySettled: number;
}

export interface ExpansionDataV1 {
  version: number;
  tableSpaceLevel: number;
  scooterOwned: boolean;
  areaStaff: Record<string, number>;
  armyWeaponTier: WeaponTier;
  armySquadSize: number;
  armyArmorLevel: number;
  warWon: boolean;
  missionStats: MissionStats;
  claimedMissions: string[];
  stars: number;
  prestigeLevel: number;
  activeCity: CityThemeId;
}

export const EXPANSION_STORAGE_KEY = 'brew_empire_expansion_v2';

export const AREA_STAFF_CATALOG: AreaStaffDef[] = AREA_STAFF_ROLES;

export const DAILY_MISSIONS: MissionDef[] = [
  { id: 'm_serve_20', title: 'Serve 20 G Tie Orders', statKey: 'cupsServed', target: 20, cashReward: 200, starReward: 1 },
  { id: 'm_clean_5', title: 'Clean 5 Messy Tables', statKey: 'tablesCleaned', target: 5, cashReward: 260, starReward: 1 },
  { id: 'm_settle_2', title: 'Settle 2 Angry Customer Calls', statKey: 'angrySettled', target: 2, cashReward: 420, starReward: 2 },
  { id: 'm_hire_3', title: 'Hire 3 G Tie Staff or Guards', statKey: 'staffHired', target: 3, cashReward: 650, starReward: 2 },
  { id: 'm_thief_3', title: 'Catch 3 Shadow City Thieves', statKey: 'thievesCaught', target: 3, cashReward: 1800, starReward: 3 },
  { id: 'm_unlock_10', title: 'Unlock 10 G Tie Properties', statKey: 'buildingsUnlocked', target: 10, cashReward: 4500, starReward: 3 },
  { id: 'm_cash_50k', title: 'Earn $50,000 Total Cash', statKey: 'cashEarned', target: 50000, cashReward: 8500, starReward: 4 },
  { id: 'm_unlock_25', title: 'Own 25 G Tie Landmarks', statKey: 'buildingsUnlocked', target: 25, cashReward: 45000, starReward: 5 },
];

export function createDefaultExpansion(): ExpansionDataV1 {
  const areaStaff: Record<string, number> = {};
  for (const role of AREA_STAFF_ROLES) {
    areaStaff[role.id] = 0;
  }
  return {
    version: 3,
    tableSpaceLevel: 0,
    scooterOwned: false,
    areaStaff,
    armyWeaponTier: 0,
    armySquadSize: 0,
    armyArmorLevel: 0,
    warWon: false,
    missionStats: {
      cupsServed: 0,
      tablesCleaned: 0,
      buildingsUnlocked: 4,
      staffHired: 0,
      cashEarned: 0,
      thievesCaught: 0,
      angrySettled: 0,
    },
    claimedMissions: [],
    stars: 0,
    prestigeLevel: 0,
    activeCity: 'brew-city',
  };
}

export function getAreaStaffCost(def: AreaStaffDef, currentCount: number): number {
  return Math.round(def.cost * Math.pow(1.9, currentCount));
}

export function getFameMultiplier(prestigeLevel: number): number {
  return 1 + Math.max(0, prestigeLevel) * 0.5;
}

export function getHQAccountantCount(areaStaff: Record<string, number>): number {
  return areaStaff['staff_hq_accountant'] ?? 0;
}

export function hasZoneHRManager(zone: ZoneId, areaStaff: Record<string, number>): boolean {
  if (zone <= 2) return (areaStaff['staff_z2_hr'] ?? 0) > 0;
  if (zone === 3) return (areaStaff['staff_z3_hr'] ?? 0) > 0;
  if (zone === 4) return (areaStaff['staff_z4_hr'] ?? 0) > 0;
  if (zone === 5) return (areaStaff['staff_z5_hr'] ?? 0) > 0;
  return (areaStaff['staff_city_hall'] ?? 0) > 0;
}

export function computeManagedCityIncomePerSec(
  unlockedIds: Set<string>,
  areaStaff: Record<string, number>
): { buildingIncome: number; staffIncome: number; totalBasePerSec: number; avgEfficiencyPct: number } {
  let buildingIncome = 0;
  let staffIncome = 0;
  let trackedCount = 0;
  let efficiencySum = 0;

  for (const cfg of CITY_1_ENTITIES) {
    if (!unlockedIds.has(cfg.id) || !cfg.passiveIncomePerSec) continue;

    const matchingRoles = AREA_STAFF_ROLES.filter((r) => r.entityId === cfg.id && !r.isManager);
    const hiredHere = matchingRoles.reduce((sum, r) => sum + (areaStaff[r.id] ?? 0), 0);
    const hasHR = hasZoneHRManager(cfg.zone, areaStaff);

    let eff = 0.25;
    if (hiredHere > 0) eff = Math.min(0.9, 0.75 + (hiredHere - 1) * 0.15);
    if (hasHR) eff = Math.max(eff, hiredHere > 0 ? 1.0 : 0.65);

    buildingIncome += cfg.passiveIncomePerSec * eff;
    trackedCount++;
    efficiencySum += eff;
  }

  for (const role of AREA_STAFF_ROLES) {
    const count = areaStaff[role.id] ?? 0;
    if (count > 0 && unlockedIds.has(role.entityId)) {
      staffIncome += count * role.incomePerSec;
    }
  }

  const hqBoost = 1 + Math.min(4, getHQAccountantCount(areaStaff)) * 0.08;
  const totalBasePerSec = Math.round((buildingIncome + staffIncome) * hqBoost);
  const avgEfficiencyPct = trackedCount > 0 ? Math.round((efficiencySum / trackedCount) * 100) : 100;

  return {
    buildingIncome: Math.round(buildingIncome),
    staffIncome: Math.round(staffIncome),
    totalBasePerSec,
    avgEfficiencyPct,
  };
}

export function getTotalAreaStaffIncome(areaStaff: Record<string, number>): number {
  let base = 0;
  for (const def of AREA_STAFF_ROLES) {
    base += (areaStaff[def.id] ?? 0) * def.incomePerSec;
  }
  const hqBoost = 1 + Math.min(4, getHQAccountantCount(areaStaff)) * 0.08;
  return Math.round(base * hqBoost);
}

export function getTotalAreaStaffCount(areaStaff: Record<string, number>): number {
  return Object.values(areaStaff).reduce((sum, n) => sum + n, 0);
}

export function calculateOfflineEarnings(
  savedAtMs: number,
  incomePerSec: number
): { secondsAway: number; earned: number } | null {
  const secondsAway = Math.floor((Date.now() - savedAtMs) / 1000);
  if (secondsAway < 30 || incomePerSec <= 0) return null;
  const cappedSeconds = Math.min(secondsAway, 8 * 3600);
  const earned = Math.max(10, Math.round(cappedSeconds * incomePerSec * 0.3));
  return { secondsAway: cappedSeconds, earned };
}

export function loadExpansion(): ExpansionDataV1 {
  const fallback = createDefaultExpansion();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(EXPANSION_STORAGE_KEY);
    if (!raw) return fallback;
    const obj = JSON.parse(raw) as Partial<ExpansionDataV1>;
    const tier = typeof obj.armyWeaponTier === 'number' ? Math.max(0, Math.min(5, Math.floor(obj.armyWeaponTier))) : 0;
    return {
      ...fallback,
      ...obj,
      armyWeaponTier: tier as WeaponTier,
      armySquadSize: typeof obj.armySquadSize === 'number' ? Math.max(0, Math.min(MAX_ARMY_SQUAD, Math.floor(obj.armySquadSize))) : 0,
      armyArmorLevel: typeof obj.armyArmorLevel === 'number' ? Math.max(0, Math.min(MAX_ARMY_ARMOR, Math.floor(obj.armyArmorLevel))) : 0,
      warWon: Boolean(obj.warWon),
      areaStaff: { ...fallback.areaStaff, ...(obj.areaStaff ?? {}) },
      missionStats: { ...fallback.missionStats, ...(obj.missionStats ?? {}) },
      claimedMissions: Array.isArray(obj.claimedMissions) ? obj.claimedMissions : [],
      activeCity: obj.activeCity === 'neon-harbor' ? 'neon-harbor' : 'brew-city',
    };
  } catch {
    return fallback;
  }
}

export function saveExpansion(data: ExpansionDataV1): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EXPANSION_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearExpansion(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(EXPANSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
