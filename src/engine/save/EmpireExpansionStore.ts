import {
  AREA_STAFF_ROLES,
  AreaStaffConfig,
  CITY_1_ENTITIES,
  CityThemeId,
  ZoneId,
} from '@/data/cities/city1-brew-city';
import { SCOOTER_COST } from '@/engine/save/SaveManager';

export { SCOOTER_COST };
export type AreaStaffKey = string;
export type AreaStaffDef = AreaStaffConfig;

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
}

export interface ExpansionDataV1 {
  version: number;
  tableSpaceLevel: number;
  scooterOwned: boolean;
  areaStaff: Record<string, number>;
  missionStats: MissionStats;
  claimedMissions: string[];
  stars: number;
  prestigeLevel: number;
  activeCity: CityThemeId;
}

export const EXPANSION_STORAGE_KEY = 'brew_empire_expansion_v2';

export const AREA_STAFF_CATALOG: AreaStaffDef[] = AREA_STAFF_ROLES;

export const DAILY_MISSIONS: MissionDef[] = [
  { id: 'm_serve_15', title: 'Serve 15 Fresh Orders', statKey: 'cupsServed', target: 15, cashReward: 120, starReward: 1 },
  { id: 'm_clean_5', title: 'Clean 5 Messy Tables', statKey: 'tablesCleaned', target: 5, cashReward: 180, starReward: 1 },
  { id: 'm_hire_2', title: 'Hire 2 Staff Members', statKey: 'staffHired', target: 2, cashReward: 320, starReward: 2 },
  { id: 'm_unlock_7', title: 'Unlock 7 City Properties', statKey: 'buildingsUnlocked', target: 7, cashReward: 750, starReward: 2 },
  { id: 'm_serve_75', title: 'Serve 75 Total Orders', statKey: 'cupsServed', target: 75, cashReward: 1600, starReward: 3 },
  { id: 'm_cash_15k', title: 'Earn $15,000 Total Cash', statKey: 'cashEarned', target: 15000, cashReward: 2200, starReward: 3 },
  { id: 'm_unlock_20', title: 'Own 20 City Landmarks', statKey: 'buildingsUnlocked', target: 20, cashReward: 18000, starReward: 5 },
];

export function createDefaultExpansion(): ExpansionDataV1 {
  const areaStaff: Record<string, number> = {};
  for (const role of AREA_STAFF_ROLES) {
    areaStaff[role.id] = 0;
  }
  return {
    version: 2,
    tableSpaceLevel: 0,
    scooterOwned: false,
    areaStaff,
    missionStats: {
      cupsServed: 0,
      tablesCleaned: 0,
      buildingsUnlocked: 4,
      staffHired: 0,
      cashEarned: 0,
    },
    claimedMissions: [],
    stars: 0,
    prestigeLevel: 0,
    activeCity: 'brew-city',
  };
}

export function getAreaStaffCost(def: AreaStaffDef, currentCount: number): number {
  return Math.round(def.cost * Math.pow(1.85, currentCount));
}

export function getFameMultiplier(prestigeLevel: number): number {
  // Balanced Prestige growth: +50% per prestige level instead of exponential explosion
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

/**
 * Real Tycoon Economy Formula:
 * - Unlocked building without its own staff earns 25% base output.
 * - Hiring that building's dedicated server/worker lifts it to 75% (+15% for extra worker).
 * - Hiring that Zone's HR Manager brings it to 100% full efficiency.
 * - Each Brew HQ Finance Accountant adds +8% global ledger boost (max +32%).
 */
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
  const earned = Math.max(10, Math.round(cappedSeconds * incomePerSec * 0.35));
  return { secondsAway: cappedSeconds, earned };
}

export function loadExpansion(): ExpansionDataV1 {
  const fallback = createDefaultExpansion();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(EXPANSION_STORAGE_KEY);
    if (!raw) return fallback;
    const obj = JSON.parse(raw) as Partial<ExpansionDataV1>;
    return {
      ...fallback,
      ...obj,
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
