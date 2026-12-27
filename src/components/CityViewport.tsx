'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AREA_STAFF_ROLES, ZONE_CAMERAS, ZoneId } from '@/data/cities/city1-brew-city';
import { INTERACTIVE_BUSINESSES } from '@/data/businesses/four-new-businesses';
import { CityBuilder, NextGoalInfo } from '@/engine/city/CityBuilder';
import { PlayerController, PlayerHudSnapshot } from '@/engine/player/PlayerController';
import { AISystem, StaffHudSnapshot } from '@/engine/ai/AISystem';
import { InteractiveBusinessEngine } from '@/engine/ai/InteractiveBusinessEngine';
import { DefenseWarSnapshot, DefenseWarSystem } from '@/engine/ai/DefenseWarSystem';
import { WeaponTier } from '@/engine/city/HumanoidBuilder';
import {
  clearSave,
  CURRENT_SAVE_VERSION,
  DEFAULT_UPGRADES,
  formatMoney,
  getUpgradeCost,
  loadSave,
  SCOOTER_COST,
  UPGRADE_LIST,
  UpgradeId,
  UpgradeLevels,
  writeSave,
} from '@/engine/save/SaveManager';
import {
  AngryCustomerCall,
  ARMY_WEAPONS,
  AreaStaffDef,
  calculateOfflineEarnings,
  clearExpansion,
  computeManagedCityIncomePerSec,
  createDefaultExpansion,
  DAILY_MISSIONS,
  ExpansionDataV1,
  FINAL_WAR_REWARD,
  getAreaStaffCost,
  getArmyArmorCost,
  getArmySoldierCost,
  getFameMultiplier,
  getHQAccountantCount,
  getTotalAreaStaffCount,
  hasZoneHRManager,
  loadExpansion,
  MAX_ARMY_ARMOR,
  MAX_ARMY_SQUAD,
  MissionDef,
  saveExpansion,
} from '@/engine/save/EmpireExpansionStore';
import { audio } from '@/engine/audio/AudioManager';
import { EffectsManager, RushHourSnapshot } from '@/engine/fx/EffectsManager';
import VirtualJoystick from '@/components/VirtualJoystick';
import UpgradeModal from '@/components/UpgradeModal';
import HQStaffModal from '@/components/HQStaffModal';
import MissionsModal from '@/components/MissionsModal';
import ArmyWarModal from '@/components/ArmyWarModal';
import MiniMap, { MiniMapSnapshot } from '@/components/MiniMap';

type CameraMode = 'play' | 'map';
type CameraAngleId = 'low' | 'iso' | 'high';

const CAMERA_ANGLES: Record<CameraAngleId, { label: string; height: number; dist: number }> = {
  low: { label: 'Low', height: 13.5, dist: 19.5 },
  iso: { label: 'Iso', height: 20.0, dist: 18.0 },
  high: { label: 'High', height: 29.0, dist: 15.5 },
};
const ANGLE_ORDER: CameraAngleId[] = ['iso', 'low', 'high'];

function filterNonInteractiveStaff(areaStaff: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const role of AREA_STAFF_ROLES) {
    if (!role.interactiveBusinessId && !role.defenseRole && areaStaff[role.id]) {
      out[role.id] = areaStaff[role.id];
    }
  }
  return out;
}

export default function CityViewport() {
  const mountRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<CityBuilder | null>(null);
  const playerRef = useRef<PlayerController | null>(null);
  const aiRef = useRef<AISystem | null>(null);
  const bizRef = useRef<InteractiveBusinessEngine | null>(null);
  const defenseRef = useRef<DefenseWarSystem | null>(null);
  const effectsRef = useRef<EffectsManager | null>(null);

  const joystickRef = useRef({ x: 0, z: 0 });
  const modeRef = useRef<CameraMode>('play');
  const angleRef = useRef<CameraAngleId>('iso');
  const hrAutoOpenedRef = useRef(false);
  const hqAutoOpenedRef = useRef(false);
  const barracksAutoOpenedRef = useRef(false);
  const serverBootPopupShownRef = useRef(false);
  const serverReadyPopupShownRef = useRef(false);
  const lastCallsHashRef = useRef('');
  const lastDefHashRef = useRef('');
  const lastReadyMissionHashRef = useRef('');
  const upgradesRef = useRef<UpgradeLevels>({ ...DEFAULT_UPGRADES });
  const expansionRef = useRef<ExpansionDataV1>(createDefaultExpansion());
  const unlockedIdsRef = useRef<Set<string>>(new Set());

  const goalPanRef = useRef<{ active: boolean; target: THREE.Vector3; timer: number; zoom: number }>({
    active: false,
    target: new THREE.Vector3(),
    timer: 0,
    zoom: 1.05,
  });

  const camTargetRef = useRef(new THREE.Vector3(0, 0, 3.6));
  const desiredTargetRef = useRef(new THREE.Vector3(0, 0, 3.6));
  const zoomRef = useRef(0.95);
  const desiredZoomRef = useRef(0.95);
  const camHeightRef = useRef(CAMERA_ANGLES.iso.height);
  const camDistRef = useRef(CAMERA_ANGLES.iso.dist);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(0.95);

  const [webglError, setWebglError] = useState<string | null>(null);
  const [mode, setMode] = useState<CameraMode>('play');
  const [cameraAngle, setCameraAngle] = useState<CameraAngleId>('iso');
  const [activeZone, setActiveZone] = useState<ZoneId>(1);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [hqStaffOpen, setHqStaffOpen] = useState(false);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [armyOpen, setArmyOpen] = useState(false);
  const [buyServerPopupOpen, setBuyServerPopupOpen] = useState(false);
  const [finaleOpen, setFinaleOpen] = useState(false);
  const [warVictoryOpen, setWarVictoryOpen] = useState(false);
  const [offlineVault, setOfflineVault] = useState<{ secondsAway: number; earned: number } | null>(null);

  const [cityHallOwned, setCityHallOwned] = useState(false);
  const [unlockedSet, setUnlockedSet] = useState<Set<string>>(new Set());
  const [nextGoal, setNextGoal] = useState<NextGoalInfo | null>(null);
  const [upgrades, setUpgrades] = useState<UpgradeLevels>({ ...DEFAULT_UPGRADES });
  const [expansion, setExpansion] = useState<ExpansionDataV1>(createDefaultExpansion());
  const [lastSavedText, setLastSavedText] = useState('Not saved yet');

  const [angryCalls, setAngryCalls] = useState<AngryCustomerCall[]>([]);
  const [defenseSnap, setDefenseSnap] = useState<DefenseWarSnapshot>({
    thiefActive: false,
    thiefStolenCash: 0,
    thiefTargetName: '',
    nextRaidSeconds: 55,
    cityWallProtected: false,
    policeCount: 0,
    guardCount: 0,
    armyCount: 0,
    warPhase: 'peace',
    bossHp: 0,
    bossMaxHp: 2400,
    enemyGuardsLeft: 0,
  });

  const [rush, setRush] = useState<RushHourSnapshot>({
    active: false,
    secondsLeft: 0,
    nextInSeconds: 45,
  });
  const [hud, setHud] = useState<PlayerHudSnapshot>({
    cash: 40,
    stackCount: 0,
    maxStack: 5,
    cashMultiplier: 1.0,
    scooterActive: false,
    hint: 'Drag anywhere on screen to brew G Tie Tea & stock the Counter!',
    activePad: null,
    nearbySite: null,
  });
  const [staff, setStaff] = useState<StaffHudSnapshot>({
    servers: 0,
    areaWorkers: 0,
    cleaners: 0,
    serverCost: 360,
    cleanerCost: 280,
    hrDeskUnlocked: false,
    dirtyTables: 0,
    waitingCustomers: 0,
    z1CounterStock: 0,
    z2CounterStock: 0,
    maxLaneStack: 6,
    nextServerRoleLabel: 'Cashier (Sells at Counter)',
  });
  const [stats, setStats] = useState({ unlocked: 4, total: 46, percent: 9, passivePerSec: 0 });
  const [banner, setBanner] = useState('G TIE 3D • GAMERKIE PRESENT — DRAG TO PLAY');

  const syncDefenseEngine = useCallback((exp: ExpansionDataV1) => {
    defenseRef.current?.syncConfig({
      guardCount: exp.areaStaff['staff_security_guard'] ?? 0,
      policeCount: exp.areaStaff['staff_police_officer'] ?? 0,
      armySquadSize: exp.armySquadSize,
      armyWeaponTier: exp.armyWeaponTier,
      armyArmorLevel: exp.armyArmorLevel,
      warWon: exp.warWon,
    });
    playerRef.current?.setWeaponTier(exp.armyWeaponTier);
  }, []);

  const pushManagedIncome = useCallback((ids: Set<string>, exp: ExpansionDataV1) => {
    const managed = computeManagedCityIncomePerSec(ids, exp.areaStaff);
    playerRef.current?.setManagedIncomePerSec(managed.totalBasePerSec);
  }, []);

  const updateExpansionState = useCallback(
    (updater: (prev: ExpansionDataV1) => ExpansionDataV1) => {
      const next = updater(expansionRef.current);
      expansionRef.current = next;
      setExpansion(next);
      saveExpansion(next);

      aiRef.current?.syncHiredAreaStaff(filterNonInteractiveStaff(next.areaStaff));
      bizRef.current?.syncHiredStaff(next.areaStaff);
      syncDefenseEngine(next);
      playerRef.current?.setFameMultiplier(getFameMultiplier(next.prestigeLevel));
      cityRef.current?.setCityTheme(next.activeCity);
      pushManagedIncome(unlockedIdsRef.current, next);
    },
    [pushManagedIncome, syncDefenseEngine]
  );

  const persistGame = useCallback(() => {
    const city = cityRef.current;
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!city || !player || !ai) return;

    const unlockedIds: string[] = [];
    city.entities.forEach((ent) => {
      if (ent.unlocked) unlockedIds.push(ent.id);
    });

    const aiSnap = ai.getSnapshot();
    const exp = expansionRef.current;
    const hiredAreaIds = Object.entries(exp.areaStaff)
      .filter(([, count]) => count > 0)
      .map(([k]) => k);

    const ok = writeSave({
      saveVersion: CURRENT_SAVE_VERSION,
      savedAt: Date.now(),
      cash: Math.floor(player.cash),
      unlockedIds,
      padPaid: player.getPadPaidRecord(),
      servers: aiSnap.servers,
      cleaners: aiSnap.cleaners,
      hqAccountants: getHQAccountantCount(exp.areaStaff),
      areaStaffIds: hiredAreaIds,
      scooterUnlocked: exp.scooterOwned,
      prestigeLevel: exp.prestigeLevel,
      activeCity: exp.activeCity,
      upgrades: { ...upgradesRef.current },
      missions: {
        cupsServed: exp.missionStats.cupsServed,
        tablesCleaned: exp.missionStats.tablesCleaned,
        buildingsBought: exp.missionStats.buildingsUnlocked,
        staffHired: exp.missionStats.staffHired,
        claimedIds: [...exp.claimedMissions],
        stars: exp.stars,
      },
    });
    saveExpansion(exp);

    if (ok) {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastSavedText(`Saved at ${timeStr}`);
    }
  }, []);

  const syncStats = useCallback(() => {
    const city = cityRef.current;
    if (city) {
      const ow = city.getOwnershipStats();
      setStats(ow);
      setCityHallOwned(Boolean(city.entities.get('z6_brew_tower_hq')?.unlocked));
      setNextGoal(city.getNextBuyableEntity());

      const ids = new Set<string>();
      city.entities.forEach((e) => {
        if (e.unlocked) ids.add(e.id);
      });
      unlockedIdsRef.current = ids;
      setUnlockedSet(ids);
      pushManagedIncome(ids, expansionRef.current);

      if (ow.unlocked > expansionRef.current.missionStats.buildingsUnlocked) {
        updateExpansionState((prev) => ({
          ...prev,
          missionStats: { ...prev.missionStats, buildingsUnlocked: ow.unlocked },
        }));
      }
    }
    aiRef.current?.syncAreaWorkers();
    bizRef.current?.syncHiredStaff(expansionRef.current.areaStaff);
    syncDefenseEngine(expansionRef.current);
    aiRef.current?.emitStaffHud();
  }, [pushManagedIncome, syncDefenseEngine, updateExpansionState]);

  const focusNextGoalCamera = useCallback(() => {
    const city = cityRef.current;
    if (!city) return;
    const goal = city.getNextBuyableEntity();
    setNextGoal(goal);
    if (!goal) return;

    const paid = playerRef.current?.getPaidForEntity(goal.id) ?? 0;
    const left = Math.max(0, goal.cost - paid);

    joystickRef.current.x = 0;
    joystickRef.current.z = 0;
    setMode('play');
    goalPanRef.current = {
      active: true,
      target: goal.padWorldPos.clone(),
      timer: 2.2,
      zoom: 1.15,
    };
    setBanner(
      paid > 0
        ? `NEXT BUY: ${goal.label.toUpperCase()} — PAID ${formatMoney(paid)} / LEFT ${formatMoney(left)}`
        : `NEXT BUY: ${goal.label.toUpperCase()} (${formatMoney(goal.cost)})`
    );
  }, []);

  const getMiniMapSnapshot = useCallback((): MiniMapSnapshot | null => {
    const city = cityRef.current;
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!city || !player || !ai) return null;

    const entities = Array.from(city.entities.values()).map((e) => ({
      x: e.config.position[0],
      z: e.config.position[2],
      w: e.config.size[0],
      d: e.config.size[2],
      unlocked: e.unlocked,
    }));

    const goal = city.getNextBuyableEntity();
    const actors = [
      ...ai.getMiniMapActors(),
      ...(bizRef.current?.getMiniMapActors() ?? []),
      ...(defenseRef.current?.getMiniMapActors() ?? []),
    ];

    return {
      playerX: player.root.position.x,
      playerZ: player.root.position.z,
      playerRotY: player.root.rotation.y,
      entities,
      actors,
      nextGoal: goal ? { x: goal.padWorldPos.x, z: goal.padWorldPos.z } : null,
    };
  }, []);

  useEffect(() => {
    modeRef.current = mode;
    joystickRef.current.x = 0;
    joystickRef.current.z = 0;
    if (mode === 'play') desiredZoomRef.current = Math.min(desiredZoomRef.current, 1.35);
  }, [mode]);

  useEffect(() => {
    angleRef.current = cameraAngle;
  }, [cameraAngle]);

  const anyModalOpen =
    hqStaffOpen ||
    upgradesOpen ||
    missionsOpen ||
    armyOpen ||
    buyServerPopupOpen ||
    finaleOpen ||
    warVictoryOpen ||
    Boolean(offlineVault);

  useEffect(() => {
    if (anyModalOpen) {
      joystickRef.current.x = 0;
      joystickRef.current.z = 0;
    }
  }, [anyModalOpen]);

  // First-time "BUY SERVER" Popup
  useEffect(() => {
    if (staff.servers > 0 || offlineVault || webglError) return;

    if (!serverBootPopupShownRef.current) {
      const t = window.setTimeout(() => {
        if (!serverBootPopupShownRef.current && (aiRef.current?.getSnapshot().servers ?? 0) === 0) {
          serverBootPopupShownRef.current = true;
          setBuyServerPopupOpen(true);
        }
      }, 700);
      return () => window.clearTimeout(t);
    }

    if (
      !serverReadyPopupShownRef.current &&
      hud.cash >= staff.serverCost &&
      !anyModalOpen
    ) {
      serverReadyPopupShownRef.current = true;
      setBuyServerPopupOpen(true);
    }
  }, [staff.servers, staff.serverCost, hud.cash, offlineVault, anyModalOpen, webglError]);

  useEffect(() => {
    setMuted(audio.initMuteFromStorage());
    const unlockAudio = () => audio.unlock();
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));

    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const getSafeSize = () => ({
      w: Math.max(1, container.clientWidth || window.innerWidth || 360),
      h: Math.max(1, container.clientHeight || window.innerHeight || 640),
    });

    const initial = getSafeSize();
    const isMobile = initial.w < 900 || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: false,
        stencil: false,
        depth: true,
        precision: isMobile ? 'mediump' : 'highp',
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL graphics could not start. Tap Reload Game to try again.');
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, initial.w / initial.h, 0.5, 560);

    // Locked mobile pixelRatio = 1 for silky-smooth 60 FPS & zero GPU memory crash
    renderer.setPixelRatio(isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initial.w, initial.h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
      const sz = getSafeSize();
      camera.aspect = sz.w / sz.h;
      camera.updateProjectionMatrix();
      renderer.setSize(sz.w, sz.h, false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    const city = new CityBuilder(scene);
    cityRef.current = city;

    const effects = new EffectsManager(scene, {
      onRushChange: (snap) => setRush(snap),
      onBanner: (text) => setBanner(text),
    });
    effectsRef.current = effects;

    let panTimeout: number | undefined;

    const player = new PlayerController(city, {
      onHudChange: (snapshot) => setHud(snapshot),
      onBanner: (text) => setBanner(text),
      onCashEarned: (amt) => {
        expansionRef.current.missionStats.cashEarned += amt;
      },
      onEntityUnlocked: (entityId) => {
        syncStats();
        persistGame();
        if (entityId === 'z6_brew_tower_hq') {
          setFinaleOpen(true);
        } else {
          window.clearTimeout(panTimeout);
          panTimeout = window.setTimeout(() => focusNextGoalCamera(), 700);
        }
      },
    });
    playerRef.current = player;
    player.attachEffects(effects);

    const handleAngryTimeout = (penalty: number, loc: string) => {
      const deducted = player.deductCashSafe(penalty);
      audio.playError();
      setBanner(`UNHAPPY CUSTOMER LEFT ${loc.toUpperCase()} — LOST $${deducted} REFUND!`);
    };

    const ai = new AISystem(city, {
      onSpawnCash: (pos, amount) => {
        const boosted = Math.max(1, Math.round(amount * player.getEffectiveCashMultiplier()));
        player.spawnCashBill(pos, boosted);
      },
      onStaffChange: (snapshot) => setStaff(snapshot),
      onBanner: (text) => {
        setBanner(text);
        if (text.startsWith('VIP')) audio.playVipArrival();
      },
      onCupServed: () => {
        expansionRef.current.missionStats.cupsServed += 1;
      },
      onTableCleaned: () => {
        expansionRef.current.missionStats.tablesCleaned += 1;
      },
      onAngryTimeout: handleAngryTimeout,
    });
    aiRef.current = ai;
    player.attachAI(ai);

    const biz = new InteractiveBusinessEngine(city, {
      onSpawnCash: (pos, amount) => {
        const boosted = Math.max(1, Math.round(amount * player.getEffectiveCashMultiplier()));
        player.spawnCashBill(pos, boosted);
      },
      onOrderServed: () => {
        expansionRef.current.missionStats.cupsServed += 1;
      },
      onBanner: (text) => setBanner(text),
      onAngryTimeout: handleAngryTimeout,
    });
    bizRef.current = biz;
    player.attachBusinesses(biz);

    const defense = new DefenseWarSystem(city, {
      onRobPlayerCash: (requested, locName) => {
        const stolen = player.deductCashSafe(requested);
        audio.playError();
        effects.spawnTextPopup(
          player.root.position.clone().add(new THREE.Vector3(0, 3.0, 0)),
          `-${formatMoney(stolen)} STOLEN!`,
          '#DC2626',
          '#FEF08A',
          1.15
        );
        setBanner(`THIEF ROBBED ${locName.toUpperCase()} FOR ${formatMoney(stolen)}!`);
        return stolen;
      },
      onRecoverCash: (recovered, bounty, caughtBy) => {
        const total = recovered + bounty;
        player.addCash(total);
        audio.playUnlockFanfare(false);
        setBanner(
          `${caughtBy.toUpperCase()} CAUGHT THIEF! +${formatMoney(recovered)} RECOVERED + ${formatMoney(bounty)} BOUNTY!`
        );
      },
      onBanner: (text) => setBanner(text),
      onThiefCaught: () => {
        expansionRef.current.missionStats.thievesCaught += 1;
      },
      onCombatSpark: (pos, label) => {
        if (label) {
          effects.spawnTextPopup(pos.add(new THREE.Vector3(0, 2.5, 0)), label, '#FEF08A', '#0F172A', 1.15);
        }
      },
      onWarVictory: (rewardAmount) => {
        player.addCash(rewardAmount);
        effects.startFireworksShow(14, city.getRivalFortressCenter());
        audio.playUnlockFanfare(true);
        updateExpansionState((prev) => ({
          ...prev,
          warWon: true,
          stars: prev.stars + 25,
        }));
        setBanner('VICTORY! SHADOW CITY CONQUERED — YOU WON $5,000,000,000!');
        setWarVictoryOpen(true);
        persistGame();
      },
    });
    defenseRef.current = defense;

    const loadedExp = loadExpansion();
    expansionRef.current = loadedExp;
    setExpansion(loadedExp);
    ai.syncHiredAreaStaff(filterNonInteractiveStaff(loadedExp.areaStaff));
    biz.syncHiredStaff(loadedExp.areaStaff);
    player.setFameMultiplier(getFameMultiplier(loadedExp.prestigeLevel));
    player.setWeaponTier(loadedExp.armyWeaponTier);
    city.setCityTheme(loadedExp.activeCity);

    const saved = loadSave();
    if (saved) {
      saved.unlockedIds.forEach((id) => {
        const ent = city.entities.get(id);
        if (ent && !ent.unlocked) {
          ent.unlocked = true;
          ent.popProgress = 1;
          ent.lockedGroup.visible = false;
          ent.unlockedGroup.visible = true;
          ent.unlockedGroup.scale.set(1, 1, 1);
          if (ent.padGroup) ent.padGroup.visible = false;
        }
      });

      city.syncWallVisibility();
      city.refreshNextGoalBeacon();
      city.rebuildSolidColliders();
      upgradesRef.current = { ...saved.upgrades };
      setUpgrades({ ...saved.upgrades });
      player.restoreProgress(saved.cash, saved.padPaid, saved.upgrades);
      const laneCap = 6 + saved.upgrades.tableSpace * 2;
      ai.setMaxStackPerProduct(laneCap);
      biz.setMaxStackPerProduct(laneCap);

      for (let i = 0; i < saved.servers; i++) ai.hireServer();
      for (let i = 0; i < saved.cleaners; i++) ai.hireCleaner();
      biz.syncHiredStaff(loadedExp.areaStaff);

      const ids = new Set<string>();
      city.entities.forEach((e) => {
        if (e.unlocked) ids.add(e.id);
      });
      const managed = computeManagedCityIncomePerSec(ids, loadedExp.areaStaff);
      const totalRate = Math.round(managed.totalBasePerSec * player.getEffectiveCashMultiplier());
      const offline = calculateOfflineEarnings(saved.savedAt, totalRate);
      if (offline) setOfflineVault(offline);

      setBanner(
        loadedExp.activeCity === 'neon-harbor'
          ? 'WELCOME BACK TO G TIE NEON HARBOR!'
          : 'WELCOME BACK TO G TIE CITY • GAMERKIE!'
      );
      const savedTime = new Date(saved.savedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      setLastSavedText(`Restored (${savedTime})`);
    }
    syncDefenseEngine(loadedExp);
    syncStats();

    // Zero-Stutter Change-Detected Polling (Only updates React state when values actually change!)
    const hudPollTimer = window.setInterval(() => {
      if (document.hidden) return;

      const calls = [...ai.getAngryCalls(), ...biz.getAngryCalls()];
      const callHash = calls.map((c) => `${c.id}_${c.secondsLeft}`).join('|');
      if (callHash !== lastCallsHashRef.current) {
        lastCallsHashRef.current = callHash;
        setAngryCalls(calls);
      }

      const dSnap = defense.getSnapshot();
      const defHash = `${dSnap.thiefActive}_${dSnap.nextRaidSeconds}_${dSnap.cityWallProtected}_${dSnap.warPhase}_${dSnap.bossHp}_${dSnap.enemyGuardsLeft}_${dSnap.armyCount}`;
      if (defHash !== lastDefHashRef.current) {
        lastDefHashRef.current = defHash;
        setDefenseSnap(dSnap);
      }

      const expCur = expansionRef.current;
      const readyKey = DAILY_MISSIONS.filter(
        (m) => !expCur.claimedMissions.includes(m.id) && (expCur.missionStats[m.statKey] ?? 0) >= m.target
      )
        .map((m) => m.id)
        .join(',');
      if (readyKey !== lastReadyMissionHashRef.current) {
        lastReadyMissionHashRef.current = readyKey;
        setExpansion({ ...expCur, missionStats: { ...expCur.missionStats } });
      }
    }, 500);

    const saveTimer = window.setInterval(() => {
      if (!document.hidden) persistGame();
    }, 5000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') persistGame();
    };
    const onBeforeUnload = () => persistGame();

    const keys = new Set<string>();
    let dragging = false;
    let lastPos = { x: 0, y: 0 };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if (k === 'e' && expansionRef.current.scooterOwned && playerRef.current) {
        playerRef.current.setScooterActive(!playerRef.current.scooterActive);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onWindowBlur = () => {
      keys.clear();
      dragging = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (modeRef.current !== 'map') return;
      dragging = true;
      lastPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || modeRef.current !== 'map') return;
      const dx = e.clientX - lastPos.x;
      const dy = e.clientY - lastPos.y;
      lastPos = { x: e.clientX, y: e.clientY };
      const panSpeed = 0.08 * zoomRef.current;
      desiredTargetRef.current.x = THREE.MathUtils.clamp(desiredTargetRef.current.x - dx * panSpeed, -98, 155);
      desiredTargetRef.current.z = THREE.MathUtils.clamp(desiredTargetRef.current.z - dy * panSpeed, -175, 104);
    };

    const onPointerUp = () => {
      dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      const minZ = modeRef.current === 'play' ? 0.55 : 0.7;
      const maxZ = modeRef.current === 'play' ? 2.2 : 3.8;
      desiredZoomRef.current = THREE.MathUtils.clamp(desiredZoomRef.current + e.deltaY * 0.001, minZ, maxZ);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchStartDistRef.current = Math.hypot(dx, dy);
        pinchStartZoomRef.current = desiredZoomRef.current;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (dist > 10) {
          const ratio = pinchStartDistRef.current / dist;
          const minZ = modeRef.current === 'play' ? 0.55 : 0.7;
          const maxZ = modeRef.current === 'play' ? 2.2 : 3.8;
          desiredZoomRef.current = THREE.MathUtils.clamp(pinchStartZoomRef.current * ratio, minZ, maxZ);
        }
      }
    };
    const onTouchEnd = () => {
      pinchStartDistRef.current = null;
    };

    const onResize = () => {
      const sz = getSafeSize();
      camera.aspect = sz.w / sz.h;
      camera.updateProjectionMatrix();
      renderer.setSize(sz.w, sz.h, false);
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => onResize());
      resizeObserver.observe(container);
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (contextLost || document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      let moveX = joystickRef.current.x;
      let moveZ = joystickRef.current.z;
      if (keys.has('w') || keys.has('arrowup')) moveZ -= 1;
      if (keys.has('s') || keys.has('arrowdown')) moveZ += 1;
      if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
      if (keys.has('d') || keys.has('arrowright')) moveX += 1;

      if (modeRef.current === 'play' && defense.isWarActive() && Math.hypot(moveX, moveZ) < 0.05) {
        const warTarget = defense.getWarMarchTarget();
        if (warTarget) {
          const dx = warTarget.x - player.root.position.x;
          const dz = warTarget.z - player.root.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 6.5) {
            moveX = dx / dist;
            moveZ = dz / dist;
          }
        }
      }

      if (modeRef.current === 'play') {
        player.update(dt, moveX, moveZ);

        if (goalPanRef.current.active) {
          goalPanRef.current.timer -= dt;
          desiredTargetRef.current.copy(goalPanRef.current.target);
          if (goalPanRef.current.timer <= 0) {
            goalPanRef.current.active = false;
          }
        } else {
          desiredTargetRef.current.set(player.root.position.x, 0, player.root.position.z);
        }

        const nearHr = ai.isNearHRDesk(player.root.position);
        if (nearHr && !hrAutoOpenedRef.current) {
          hrAutoOpenedRef.current = true;
          setHqStaffOpen(true);
        } else if (!nearHr) {
          hrAutoOpenedRef.current = false;
        }

        const nearHq = player.isNearHQOffice();
        if (nearHq && !hqAutoOpenedRef.current) {
          hqAutoOpenedRef.current = true;
          setHqStaffOpen(true);
        } else if (!nearHq) {
          hqAutoOpenedRef.current = false;
        }

        const nearBarracks = player.isNearArmyBarracks();
        if (nearBarracks && !barracksAutoOpenedRef.current) {
          barracksAutoOpenedRef.current = true;
          setArmyOpen(true);
        } else if (!nearBarracks) {
          barracksAutoOpenedRef.current = false;
        }
      } else {
        goalPanRef.current.active = false;
        player.update(dt, 0, 0);
        const pan = 32 * zoomRef.current * dt;
        desiredTargetRef.current.x = THREE.MathUtils.clamp(desiredTargetRef.current.x + moveX * pan, -98, 155);
        desiredTargetRef.current.z = THREE.MathUtils.clamp(desiredTargetRef.current.z + moveZ * pan, -175, 104);
      }

      const targetZoom = goalPanRef.current.active ? goalPanRef.current.zoom : desiredZoomRef.current;
      const angleSpec = CAMERA_ANGLES[angleRef.current];
      const camLerp = goalPanRef.current.active ? 0.065 : 0.11;

      camTargetRef.current.lerp(desiredTargetRef.current, camLerp);
      zoomRef.current = THREE.MathUtils.lerp(zoomRef.current, targetZoom, 0.09);
      camHeightRef.current = THREE.MathUtils.lerp(camHeightRef.current, angleSpec.height, 0.09);
      camDistRef.current = THREE.MathUtils.lerp(camDistRef.current, angleSpec.dist, 0.09);

      camera.position.set(
        camTargetRef.current.x,
        camHeightRef.current * zoomRef.current,
        camTargetRef.current.z + camDistRef.current * zoomRef.current
      );
      camera.lookAt(camTargetRef.current.x, 0.7, camTargetRef.current.z - 1.2);

      const aiDt = effects.isRushActive() ? dt * 1.25 : dt;
      ai.update(aiDt);
      biz.update(aiDt);
      defense.update(dt, player.root.position, player.cash);
      effects.update(dt);
      city.update(dt);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      persistGame();
      window.clearTimeout(panTimeout);
      window.clearInterval(hudPollTimer);
      window.clearInterval(saveTimer);
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      ai.dispose();
      biz.dispose();
      effects.dispose();
      city.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [focusNextGoalCamera, persistGame, syncDefenseEngine, syncStats, updateExpansionState]);

  // ==================== HANDLERS ====================

  const adjustZoom = (delta: number) => {
    const minZ = modeRef.current === 'play' ? 0.55 : 0.7;
    const maxZ = modeRef.current === 'play' ? 2.2 : 3.8;
    desiredZoomRef.current = THREE.MathUtils.clamp(desiredZoomRef.current + delta, minZ, maxZ);
  };

  const cycleCameraAngle = () => {
    const idx = ANGLE_ORDER.indexOf(cameraAngle);
    const next = ANGLE_ORDER[(idx + 1) % ANGLE_ORDER.length];
    setCameraAngle(next);
    setBanner(`CAMERA VIEW: ${CAMERA_ANGLES[next].label.toUpperCase()}`);
  };

  const handleToggleFullscreen = async () => {
    try {
      const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> };
      const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
      if (!document.fullscreenElement) {
        if (el.requestFullscreen) await el.requestFullscreen();
        else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      }
    } catch {
      setBanner('FULLSCREEN BLOCKED BY BROWSER');
    }
  };

  const handleSettleAngryCall = (call: AngryCustomerCall) => {
    const player = playerRef.current;
    if (!player) return;
    if (!player.spendCash(call.settleCost)) {
      audio.playError();
      setBanner(`NEED $${call.settleCost} TO SETTLE CUSTOMER COMPLAINT!`);
      return;
    }

    const ok =
      call.source === 'cafe'
        ? aiRef.current?.settleAngryCall(call.id)
        : bizRef.current?.settleAngryCall(call.id);

    if (ok) {
      audio.playUpgradeChime();
      updateExpansionState((prev) => ({
        ...prev,
        missionStats: { ...prev.missionStats, angrySettled: prev.missionStats.angrySettled + 1 },
      }));
      setAngryCalls((prev) => prev.filter((c) => c.id !== call.id));
      setBanner(`CUSTOMER SETTLED FOR $${call.settleCost} AT ${call.locationLabel.toUpperCase()}!`);
      persistGame();
    }
  };

  const handleUpgradeWeapon = () => {
    const player = playerRef.current;
    if (!player) return;
    const cur = expansionRef.current.armyWeaponTier;
    if (cur >= 5) return;
    const nextW = ARMY_WEAPONS[cur + 1];
    if (!player.spendCash(nextW.cost)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(nextW.cost)} FOR ${nextW.name.toUpperCase()}`);
      return;
    }
    updateExpansionState((prev) => ({
      ...prev,
      armyWeaponTier: (cur + 1) as WeaponTier,
    }));
    audio.playUnlockFanfare(false);
    setBanner(`EQUIPPED ${nextW.name.toUpperCase()} FOR HERO & G TIE ARMY!`);
    persistGame();
  };

  const handleRecruitSoldier = () => {
    const player = playerRef.current;
    if (!player) return;
    if (!unlockedIdsRef.current.has('z5_army_barracks')) return;
    const cur = expansionRef.current.armySquadSize;
    if (cur >= MAX_ARMY_SQUAD) return;
    const cost = getArmySoldierCost(cur);
    if (!player.spendCash(cost)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} TO RECRUIT SOLDIER`);
      return;
    }
    updateExpansionState((prev) => ({
      ...prev,
      armySquadSize: cur + 1,
      missionStats: { ...prev.missionStats, staffHired: prev.missionStats.staffHired + 1 },
    }));
    audio.playUpgradeChime();
    setBanner(`G TIE ARMY SOLDIER #${cur + 1} JOINED YOUR SQUAD!`);
    persistGame();
  };

  const handleUpgradeArmor = () => {
    const player = playerRef.current;
    if (!player) return;
    if (!unlockedIdsRef.current.has('z5_army_barracks')) return;
    const cur = expansionRef.current.armyArmorLevel;
    if (cur >= MAX_ARMY_ARMOR) return;
    const cost = getArmyArmorCost(cur);
    if (!player.spendCash(cost)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} FOR ARMOR LV.${cur + 1}`);
      return;
    }
    updateExpansionState((prev) => ({
      ...prev,
      armyArmorLevel: cur + 1,
    }));
    audio.playUpgradeChime();
    setBanner(`ARMY HEAVY ARMOR UPGRADED TO LV.${cur + 1}!`);
    persistGame();
  };

  const handleStartFinalWar = () => {
    const player = playerRef.current;
    const defense = defenseRef.current;
    if (!player || !defense) return;

    player.teleportTo(90, 15);
    setMode('play');
    setArmyOpen(false);
    desiredZoomRef.current = 1.25;
    if (defense.startFinalWar(player.root.position)) {
      audio.playUnlockFanfare(true);
    }
  };

  const handleBuyUpgrade = (id: UpgradeId) => {
    const player = playerRef.current;
    if (!player) return;
    const cfg = UPGRADE_LIST.find((u) => u.id === id);
    if (!cfg) return;
    const currentLv = upgradesRef.current[id];
    if (currentLv >= cfg.maxLevel) return;

    const cost = getUpgradeCost(id, currentLv);
    if (!player.spendCash(cost)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} FOR ${cfg.name.toUpperCase()}`);
      return;
    }

    const nextLevels: UpgradeLevels = { ...upgradesRef.current, [id]: currentLv + 1 };
    upgradesRef.current = nextLevels;
    setUpgrades(nextLevels);
    player.applyUpgradeLevels(nextLevels);

    if (id === 'tableSpace') {
      const nextCap = 6 + nextLevels.tableSpace * 2;
      aiRef.current?.setMaxStackPerProduct(nextCap);
      bizRef.current?.setMaxStackPerProduct(nextCap);
    }

    audio.playUpgradeChime();
    setBanner(`UPGRADED ${cfg.name.toUpperCase()} TO LV.${currentLv + 1}!`);
    persistGame();
  };

  const handleBuyOrToggleScooter = () => {
    const player = playerRef.current;
    if (!player) return;
    if (expansionRef.current.scooterOwned) {
      player.setScooterActive(!player.scooterActive);
      audio.playBrewPop(6);
      setBanner(player.scooterActive ? 'G TIE SCOOTER ACTIVE (1.55X SPEED)' : 'SCOOTER PARKED');
      return;
    }
    if (!player.spendCash(SCOOTER_COST)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(SCOOTER_COST)} FOR ELECTRIC SCOOTER`);
      return;
    }
    updateExpansionState((prev) => ({ ...prev, scooterOwned: true }));
    player.setScooterActive(true);
    audio.playUnlockFanfare(false);
    setBanner('G TIE ELECTRIC SCOOTER UNLOCKED!');
    persistGame();
  };

  const handleHireShopServer = () => {
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!player || !ai) return;
    const cost = ai.getServerCost();
    if (player.spendCash(cost)) {
      ai.hireServer();
      updateExpansionState((prev) => ({
        ...prev,
        missionStats: { ...prev.missionStats, staffHired: prev.missionStats.staffHired + 1 },
      }));
      audio.playUpgradeChime();
      setBuyServerPopupOpen(false);
      persistGame();
    } else {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} TO HIRE G TIE SERVER`);
    }
  };

  const handleHireCleaner = () => {
    const player = playerRef.current;
    const ai = aiRef.current;
    if (!player || !ai) return;
    const cost = ai.getCleanerCost();
    if (player.spendCash(cost)) {
      ai.hireCleaner();
      updateExpansionState((prev) => ({
        ...prev,
        missionStats: { ...prev.missionStats, staffHired: prev.missionStats.staffHired + 1 },
      }));
      audio.playUpgradeChime();
      persistGame();
    } else {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} TO HIRE CLEANER`);
    }
  };

  const handleHireAreaStaff = (def: AreaStaffDef) => {
    const player = playerRef.current;
    if (!player) return;
    const count = expansionRef.current.areaStaff[def.id] ?? 0;
    if (count >= def.maxCount || !unlockedIdsRef.current.has(def.entityId)) return;

    const cost = getAreaStaffCost(def, count);
    if (!player.spendCash(cost)) {
      audio.playError();
      setBanner(`NEED ${formatMoney(cost)} FOR ${def.roleTitle.toUpperCase()}`);
      return;
    }

    updateExpansionState((prev) => ({
      ...prev,
      areaStaff: { ...prev.areaStaff, [def.id]: count + 1 },
      missionStats: { ...prev.missionStats, staffHired: prev.missionStats.staffHired + 1 },
    }));
    audio.playUpgradeChime();
    setBanner(`HIRED ${def.roleTitle.toUpperCase()} AT ${def.areaName.toUpperCase()}!`);
    persistGame();
  };

  const handleClaimMission = (mission: MissionDef) => {
    if (expansionRef.current.claimedMissions.includes(mission.id)) return;
    const val = expansionRef.current.missionStats[mission.statKey] ?? 0;
    if (val < mission.target) return;

    playerRef.current?.addCash(mission.cashReward);
    updateExpansionState((prev) => ({
      ...prev,
      stars: prev.stars + mission.starReward,
      claimedMissions: [...prev.claimedMissions, mission.id],
    }));
    audio.playUnlockFanfare(false);
    setBanner(`MISSION CLAIMED: +${formatMoney(mission.cashReward)} & +${mission.starReward}★!`);
    persistGame();
  };

  const handlePrestigeCityTwo = () => {
    const nextPrestige = expansionRef.current.prestigeLevel + 1;
    const nextCity = expansionRef.current.activeCity === 'brew-city' ? 'neon-harbor' : 'brew-city';
    const fameMult = getFameMultiplier(nextPrestige);

    clearSave();
    upgradesRef.current = { ...DEFAULT_UPGRADES };
    setUpgrades({ ...DEFAULT_UPGRADES });
    cityRef.current?.resetToActOne();
    playerRef.current?.reset(150);
    aiRef.current?.reset();
    aiRef.current?.setMaxStackPerProduct(6);
    bizRef.current?.reset();
    bizRef.current?.setMaxStackPerProduct(6);
    defenseRef.current?.reset();

    serverBootPopupShownRef.current = false;
    serverReadyPopupShownRef.current = false;

    updateExpansionState((prev) => ({
      ...createDefaultExpansion(),
      stars: prev.stars + 10,
      prestigeLevel: nextPrestige,
      activeCity: nextCity,
      scooterOwned: prev.scooterOwned,
      armyWeaponTier: prev.armyWeaponTier,
    }));

    setFinaleOpen(false);
    setWarVictoryOpen(false);
    setMode('play');
    audio.playUnlockFanfare(true);
    setBanner(
      `LAUNCHED ${nextCity === 'neon-harbor' ? 'G TIE NEON HARBOR' : 'G TIE CITY'} — PERMANENT ${fameMult.toFixed(1)}X FAME!`
    );
    syncStats();
    persistGame();
  };

  const handleReset = () => {
    clearSave();
    clearExpansion();
    upgradesRef.current = { ...DEFAULT_UPGRADES };
    setUpgrades({ ...DEFAULT_UPGRADES });
    const fresh = createDefaultExpansion();
    expansionRef.current = fresh;
    setExpansion(fresh);
    goalPanRef.current.active = false;
    cityRef.current?.resetToActOne();
    cityRef.current?.setCityTheme('brew-city');
    playerRef.current?.reset(40);
    playerRef.current?.setFameMultiplier(1);
    playerRef.current?.setManagedIncomePerSec(0);
    aiRef.current?.reset();
    aiRef.current?.setMaxStackPerProduct(6);
    aiRef.current?.syncHiredAreaStaff(filterNonInteractiveStaff(fresh.areaStaff));
    bizRef.current?.reset();
    bizRef.current?.setMaxStackPerProduct(6);
    bizRef.current?.syncHiredStaff(fresh.areaStaff);
    defenseRef.current?.reset();
    effectsRef.current?.reset();
    serverBootPopupShownRef.current = false;
    serverReadyPopupShownRef.current = false;
    setAngryCalls([]);
    setHqStaffOpen(false);
    setUpgradesOpen(false);
    setMissionsOpen(false);
    setArmyOpen(false);
    setBuyServerPopupOpen(true);
    setFinaleOpen(false);
    setWarVictoryOpen(false);
    setOfflineVault(null);
    setMode('play');
    setActiveZone(1);
    setLastSavedText('Reset to fresh save');
    setBanner('G TIE 3D • RESET TO ACT 1 TEA CART');
    syncStats();
  };

  const jumpToZone = (zone: ZoneId) => {
    setMode('map');
    setActiveZone(zone);
    const cam = ZONE_CAMERAS[zone];
    desiredTargetRef.current.set(...cam.target);
    desiredZoomRef.current = cam.zoom;
    setBanner(cam.name.toUpperCase());
  };

  const visitLocation = (x: number, z: number, label: string, teleportPlayer: boolean) => {
    if (teleportPlayer) {
      playerRef.current?.teleportTo(x, z);
      setMode('play');
      desiredTargetRef.current.set(x, 0, z);
      desiredZoomRef.current = 0.95;
      setBanner(`ARRIVED AT ${label.toUpperCase()}`);
    } else {
      setMode('map');
      desiredTargetRef.current.set(x, 0, z);
      desiredZoomRef.current = 1.35;
      setBanner(`PREVIEWING ${label.toUpperCase()}`);
    }
  };

  if (webglError) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-900 p-5 text-center text-white">
        <div className="w-full max-w-sm rounded-3xl border-2 border-teal-400 bg-slate-800 p-6 shadow-2xl">
          <div className="mx-auto mb-2 inline-block rounded-full bg-teal-500 px-3 py-1 text-[11px] font-black text-slate-950">
            G TIE 3D • GAMERKIE
          </div>
          <p className="mt-2 text-xs text-slate-200">{webglError}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-400"
          >
            Reload Game
          </button>
        </div>
      </div>
    );
  }

  const fameMult = getFameMultiplier(expansion.prestigeLevel);
  const effectiveMult = hud.cashMultiplier * fameMult * (rush.active ? 2 : 1);
  const managed = computeManagedCityIncomePerSec(unlockedSet, expansion.areaStaff);
  const boostedPassive = Math.round(managed.totalBasePerSec * effectiveMult);

  const readyMissions = DAILY_MISSIONS.filter(
    (m) =>
      !expansion.claimedMissions.includes(m.id) &&
      (expansion.missionStats[m.statKey] ?? 0) >= m.target
  );
  const readyMissionCount = readyMissions.length;
  const firstReadyMission = readyMissions[0] ?? null;

  const nextGoalPaid = nextGoal ? playerRef.current?.getPaidForEntity(nextGoal.id) ?? 0 : 0;
  const nextGoalLeft = nextGoal ? Math.max(0, nextGoal.cost - nextGoalPaid) : 0;
  const nextGoalPct = nextGoal && nextGoal.cost > 0 ? Math.round((nextGoalPaid / nextGoal.cost) * 100) : 0;
  const activePadPct = hud.activePad ? Math.round((hud.activePad.paid / hud.activePad.cost) * 100) : 0;
  const bossHpPct = defenseSnap.bossMaxHp > 0 ? Math.round((defenseSnap.bossHp / defenseSnap.bossMaxHp) * 100) : 0;

  const nearbySiteRoles = hud.nearbySite
    ? AREA_STAFF_ROLES.filter((r) => r.entityId === hud.nearbySite!.entityId)
    : [];
  const nearbyHasUnmaxed = nearbySiteRoles.some((r) => (expansion.areaStaff[r.id] ?? 0) < r.maxCount);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-sky-200 select-none">
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {/* Anywhere Screen Drag Movement */}
      <VirtualJoystick inputRef={joystickRef} visible={mode === 'play' && !anyModalOpen} />

      {/* ZERO-OVERLAP FIXED SINGLE-LINE TOP HUD */}
      <div className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex flex-col gap-1 p-1.5 sm:p-2">
        {/* Line 1: Strictly Single-Line Stats Bar */}
        <div className="pointer-events-auto flex w-full flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar rounded-xl bg-slate-900/90 px-2 py-1 text-white shadow-lg backdrop-blur">
          <span className="shrink-0 whitespace-nowrap text-[11px] font-black tracking-wide text-teal-300">
            {expansion.activeCity === 'neon-harbor' ? 'G TIE HARBOR' : 'G TIE CITY'}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-md bg-emerald-600 px-1.5 py-0.5 text-[11px] font-extrabold">
            {formatMoney(hud.cash)}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-md bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
            TRAY {hud.stackCount}/{hud.maxStack}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-md bg-teal-700 px-1.5 py-0.5 text-[10px] font-bold">
            TABLE {staff.z1CounterStock + staff.z2CounterStock}/{staff.maxLaneStack * 3}
          </span>
          <span className="shrink-0 whitespace-nowrap rounded-md bg-sky-600 px-1.5 py-0.5 text-[10px] font-bold">
            Q {staff.waitingCustomers}
          </span>
          {defenseSnap.cityWallProtected ? (
            <span className="shrink-0 whitespace-nowrap rounded-md bg-emerald-700 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-200">
              WALL SAFE
            </span>
          ) : unlockedSet.has('z2_cafe_shell') && !defenseSnap.thiefActive && defenseSnap.warPhase === 'peace' ? (
            <span className="shrink-0 whitespace-nowrap rounded-md bg-rose-900/90 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
              RAID {defenseSnap.nextRaidSeconds}s
            </span>
          ) : null}
          {fameMult > 1 && (
            <span className="shrink-0 whitespace-nowrap rounded-md bg-fuchsia-600 px-1.5 py-0.5 text-[10px] font-black">
              {fameMult.toFixed(1)}X
            </span>
          )}
          {rush.active && (
            <span className="shrink-0 whitespace-nowrap animate-pulse rounded-md bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
              2X {rush.secondsLeft}s
            </span>
          )}
          {staff.dirtyTables > 0 && (
            <span className="shrink-0 whitespace-nowrap rounded-md bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold">
              MESS {staff.dirtyTables}
            </span>
          )}
          <span className="ml-auto shrink-0 whitespace-nowrap rounded-md bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold">
            CITY {stats.percent}% {boostedPassive > 0 ? `(+${formatMoney(boostedPassive)}/s)` : ''}
          </span>
        </div>

        {/* Line 2: Strictly Single-Line Action Tab Bar */}
        <div className="pointer-events-auto flex w-full flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            onClick={handleToggleFullscreen}
            className="shrink-0 whitespace-nowrap rounded-lg bg-slate-900/90 px-2 py-1 text-[10px] font-bold text-white shadow hover:bg-slate-800"
          >
            {isFullscreen ? 'Exit' : 'Full'}
          </button>
          <button
            onClick={() => setMuted(audio.toggleMute())}
            className={`shrink-0 whitespace-nowrap rounded-lg px-2 py-1 text-[10px] font-bold shadow ${
              muted ? 'bg-rose-600 text-white' : 'bg-slate-900/90 text-emerald-300'
            }`}
          >
            {muted ? 'Mute' : 'SFX'}
          </button>
          <button
            onClick={() => {
              setHqStaffOpen(false);
              setUpgradesOpen(false);
              setArmyOpen(false);
              setExpansion({ ...expansionRef.current, missionStats: { ...expansionRef.current.missionStats } });
              setMissionsOpen((v) => !v);
            }}
            className="relative shrink-0 whitespace-nowrap rounded-lg bg-amber-500 px-2 py-1 text-[10px] font-extrabold text-slate-950 shadow hover:bg-amber-400"
          >
            ★ {expansion.stars}
            {readyMissionCount > 0 && (
              <span className="ml-1 inline-flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-rose-600 px-1 text-[9px] font-black text-white">
                {readyMissionCount}
              </span>
            )}
          </button>
          <button
            onClick={() => {
              setHqStaffOpen(false);
              setMissionsOpen(false);
              setArmyOpen(false);
              setUpgradesOpen((v) => !v);
            }}
            className="shrink-0 whitespace-nowrap rounded-lg bg-purple-600 px-2 py-1 text-[10px] font-bold text-white shadow hover:bg-purple-500"
          >
            Upgrades
          </button>
          <button
            onClick={() => {
              setUpgradesOpen(false);
              setMissionsOpen(false);
              setArmyOpen(false);
              setHqStaffOpen((v) => !v);
            }}
            className="shrink-0 whitespace-nowrap rounded-lg bg-sky-600 px-2 py-1 text-[10px] font-bold text-white shadow hover:bg-sky-500"
          >
            Staff ({staff.servers + getTotalAreaStaffCount(expansion.areaStaff) + staff.cleaners})
          </button>
          <button
            onClick={() => {
              setUpgradesOpen(false);
              setMissionsOpen(false);
              setHqStaffOpen(false);
              setArmyOpen((v) => !v);
            }}
            className="shrink-0 whitespace-nowrap rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-extrabold text-white shadow hover:bg-rose-500"
          >
            War ({expansion.armySquadSize})
          </button>
          <button
            onClick={() => setMode(mode === 'play' ? 'map' : 'play')}
            className="shrink-0 whitespace-nowrap rounded-lg bg-teal-600 px-2 py-1 text-[10px] font-bold text-white shadow hover:bg-teal-500"
          >
            {mode === 'play' ? 'Map' : 'Play'}
          </button>
          {cityHallOwned && (
            <button
              onClick={() => setFinaleOpen(true)}
              className="shrink-0 whitespace-nowrap rounded-lg bg-fuchsia-600 px-2 py-1 text-[10px] font-extrabold text-white shadow hover:bg-fuchsia-500"
            >
              City 2
            </button>
          )}
          <button
            onClick={handleReset}
            className="shrink-0 whitespace-nowrap rounded-lg bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-200 shadow"
          >
            Reset
          </button>
        </div>

        {/* Line 3: Compact NEXT BUY Box + Status Line / Quick Claim */}
        <div className="flex items-start justify-between gap-1.5">
          {nextGoal && (
            <button
              onClick={focusNextGoalCamera}
              className="pointer-events-auto flex max-w-[185px] sm:max-w-[225px] items-center gap-1.5 rounded-xl border border-amber-400/80 bg-slate-900/90 px-2 py-1 text-left text-white shadow-lg backdrop-blur transition hover:bg-slate-800"
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-400 text-xs font-black text-slate-950">
                &rarr;
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 text-[9px] font-extrabold tracking-wider text-amber-300">
                  <span>ACT {nextGoal.zone}</span>
                  <span>{formatMoney(nextGoal.cost)}</span>
                </div>
                <div className="truncate text-[11px] font-extrabold text-white">{nextGoal.label}</div>
                {nextGoalPaid > 0 && (
                  <div className="mt-0.5">
                    <div className="flex justify-between text-[8px] font-bold">
                      <span className="text-emerald-300">Paid {formatMoney(nextGoalPaid)}</span>
                      <span className="text-rose-300">Left {formatMoney(nextGoalLeft)}</span>
                    </div>
                    <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-slate-700">
                      <div style={{ width: `${nextGoalPct}%` }} className="h-full bg-emerald-400" />
                    </div>
                  </div>
                )}
              </div>
            </button>
          )}

          <div className="ml-auto flex max-w-[52%] flex-col items-end gap-1">
            <div
              className={`max-w-full truncate rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide shadow backdrop-blur ${
                defenseSnap.thiefActive
                  ? 'animate-pulse bg-rose-600 text-white'
                  : rush.active
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900/85 text-amber-300'
              }`}
            >
              {banner}
            </div>

            {firstReadyMission && !anyModalOpen && (
              <button
                onClick={() => handleClaimMission(firstReadyMission)}
                className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-400 px-2.5 py-1 text-[10px] font-black text-slate-950 shadow-lg hover:bg-amber-300"
              >
                <span>CLAIM: +{formatMoney(firstReadyMission.cashReward)}</span>
                <span className="rounded bg-slate-950 px-1 py-0.5 text-[9px] text-amber-300">
                  +{firstReadyMission.starReward}★
                </span>
              </button>
            )}
          </div>
        </div>

        {/* FINAL WAR BOSS HP BAR */}
        {defenseSnap.warPhase === 'fighting' && (
          <div className="mx-auto w-full max-w-md rounded-2xl border-2 border-rose-500 bg-slate-950/95 p-2 text-white shadow-2xl">
            <div className="flex items-center justify-between text-[11px] font-black">
              <span className="text-rose-400">SHADOW BOSS HP</span>
              <span className="text-amber-300">
                {defenseSnap.bossHp}/{defenseSnap.bossMaxHp} &bull; GUARDS: {defenseSnap.enemyGuardsLeft}
              </span>
            </div>
            <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                style={{ width: `${bossHpPct}%` }}
                className="h-full rounded-full bg-gradient-to-r from-rose-600 to-amber-400 transition-all duration-150"
              />
            </div>
          </div>
        )}

        {/* ANGRY CUSTOMER PHONE CALL SETTLEMENT ALERTS ($10 - $100) */}
        {angryCalls.length > 0 && !anyModalOpen && (
          <div className="pointer-events-auto mx-auto flex flex-wrap justify-center gap-1.5">
            {angryCalls.slice(0, 2).map((call) => (
              <div
                key={call.id}
                className="flex items-center gap-2 rounded-xl border-2 border-amber-400 bg-rose-950/95 px-2.5 py-1 text-white shadow-xl"
              >
                <div className="text-[10px]">
                  <div className="font-black text-amber-300">
                    CALL! {call.locationLabel} ({call.secondsLeft}s)
                  </div>
                  <div className="text-[9px] text-rose-200">No service! Settle now</div>
                </div>
                <button
                  onClick={() => handleSettleAngryCall(call)}
                  disabled={hud.cash < call.settleCost}
                  className="rounded-lg bg-amber-400 px-2 py-1 text-[10px] font-black text-slate-950 shadow hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400"
                >
                  Settle ${call.settleCost}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom-Left Controls: Camera Zoom/Angle + Scooter */}
      {!anyModalOpen && (
        <div className="fixed bottom-2.5 left-2.5 z-20 flex flex-col items-start gap-1.5">
          <div className="flex items-center gap-1 rounded-xl border border-white/35 bg-slate-900/85 p-1 text-white shadow-xl backdrop-blur">
            <button
              onClick={() => adjustZoom(-0.2)}
              title="Zoom Closer"
              className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-black hover:bg-slate-700"
            >
              +
            </button>
            <button
              onClick={cycleCameraAngle}
              title="Switch Camera Angle"
              className="rounded-lg bg-teal-600 px-2 py-1 text-[10px] font-extrabold hover:bg-teal-500"
            >
              Cam: {CAMERA_ANGLES[cameraAngle].label}
            </button>
            <button
              onClick={() => adjustZoom(0.2)}
              title="Zoom Farther"
              className="rounded-lg bg-slate-800 px-2 py-1 text-xs font-black hover:bg-slate-700"
            >
              &minus;
            </button>
          </div>

          {mode === 'play' && (
            <button
              onClick={handleBuyOrToggleScooter}
              className={`rounded-xl border-2 px-2.5 py-1.5 text-[11px] font-extrabold shadow-xl transition ${
                expansion.scooterOwned
                  ? hud.scooterActive
                    ? 'border-amber-300 bg-amber-400 text-slate-950'
                    : 'border-white/50 bg-slate-900/85 text-amber-300'
                  : 'border-white/30 bg-slate-900/75 text-slate-200'
              }`}
            >
              {expansion.scooterOwned
                ? hud.scooterActive
                  ? 'Scooter: ON'
                  : 'Ride Scooter'
                : `Scooter (${formatMoney(SCOOTER_COST)})`}
            </button>
          )}
        </div>
      )}

      {/* ZERO-OVERLAP Live Pad Investment Tracker */}
      {mode === 'play' && !anyModalOpen && hud.activePad && (
        <div className="pointer-events-none fixed bottom-[112px] sm:bottom-3 left-1/2 z-20 w-[250px] sm:w-72 -translate-x-1/2 rounded-2xl border border-emerald-400/60 bg-slate-900/95 p-2.5 text-white shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between text-[11px] font-extrabold">
            <span className="truncate text-emerald-400">{hud.activePad.label.toUpperCase()}</span>
            <span className="text-amber-300">{activePadPct}%</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] font-bold">
            <span className="text-emerald-300">Invested: {formatMoney(hud.activePad.paid)}</span>
            <span className="text-rose-300">Left: {formatMoney(hud.activePad.remaining)}</span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-700">
            <div
              style={{ width: `${activePadPct}%` }}
              className="h-full rounded-full bg-emerald-400 transition-all duration-150"
            />
          </div>
        </div>
      )}

      {/* ZERO-OVERLAP On-Site Quick Staff Hire Card */}
      {mode === 'play' && !anyModalOpen && !hud.activePad && hud.nearbySite && nearbyHasUnmaxed && (
        <div className="fixed bottom-[112px] sm:bottom-3 left-1/2 z-20 w-[264px] sm:w-72 -translate-x-1/2 rounded-2xl border border-teal-400/70 bg-slate-900/95 p-2.5 text-white shadow-2xl backdrop-blur">
          <div className="mb-1 flex items-center justify-between">
            <span className="truncate text-[10px] font-extrabold text-teal-300">
              {hud.nearbySite.label.toUpperCase()}
            </span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
              {hasZoneHRManager(hud.nearbySite.zone, expansion.areaStaff) ? 'HR ACTIVE' : 'HIRE HERE'}
            </span>
          </div>
          <div className="space-y-1">
            {nearbySiteRoles.slice(0, 2).map((role) => {
              const count = expansion.areaStaff[role.id] ?? 0;
              if (count >= role.maxCount) return null;
              const cost = getAreaStaffCost(role, count);
              const canAfford = hud.cash >= cost;
              return (
                <div key={role.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-800/90 px-2 py-1">
                  <div className="min-w-0">
                    <div className="truncate text-[10px] font-bold text-white">
                      {role.roleTitle} ({count}/{role.maxCount})
                    </div>
                    <div className="text-[9px] font-semibold text-emerald-300">
                      +{formatMoney(role.incomePerSec)}/s &bull; Auto-runs
                    </div>
                  </div>
                  <button
                    onClick={() => handleHireAreaStaff(role)}
                    disabled={!canAfford}
                    className="shrink-0 rounded-lg bg-emerald-500 px-2 py-1 text-[10px] font-extrabold text-slate-950 disabled:bg-slate-700 disabled:text-slate-400"
                  >
                    {formatMoney(cost)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact Live Mini-Map */}
      {mode === 'play' && !anyModalOpen && (
        <MiniMap getSnapshot={getMiniMapSnapshot} onExpandMap={() => setMode('map')} />
      )}

      {/* FIRST-TIME "BUY SERVER" POP-UP */}
      {buyServerPopupOpen && staff.servers === 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border-2 border-teal-400 bg-slate-900 p-5 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 inline-block rounded-full bg-teal-500 px-3 py-1 text-[11px] font-black tracking-wider text-slate-950">
              FIRST STEP • G TIE STAFF
            </div>
            <h2 className="text-xl font-black text-white">BUY YOUR FIRST SERVER</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Hire a <span className="font-bold text-amber-300">G Tie Cashier</span> (White Dress &amp; Red Cap) to
              automatically serve customers at the counter and earn cash while you brew!
            </p>
            <div className="my-4 rounded-2xl border border-slate-700 bg-slate-800/90 p-3">
              <div className="text-xs font-bold text-slate-400">G Tie Counter Cashier</div>
              <div className="mt-1 text-2xl font-black text-emerald-400">{formatMoney(staff.serverCost)}</div>
              <div className="mt-1 text-[11px] font-semibold text-slate-300">
                Your Cash: <span className="text-amber-300">{formatMoney(hud.cash)}</span>
                {hud.cash < staff.serverCost && (
                  <span className="text-rose-300">
                    {' '}
                    (Need {formatMoney(staff.serverCost - hud.cash)} more)
                  </span>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setBuyServerPopupOpen(false)}
                className="flex-1 rounded-xl bg-slate-800 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
              >
                {hud.cash >= staff.serverCost ? 'Later' : 'Play & Earn'}
              </button>
              <button
                onClick={handleHireShopServer}
                disabled={hud.cash < staff.serverCost}
                className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-black text-slate-950 shadow hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400"
              >
                Buy Server ({formatMoney(staff.serverCost)})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* G Tie HQ Global Staff & HR Modal */}
      <HQStaffModal
        open={hqStaffOpen}
        cash={hud.cash}
        staff={staff}
        areaStaff={expansion.areaStaff}
        unlockedIds={unlockedSet}
        effectiveMultiplier={effectiveMult}
        onHireShopServer={handleHireShopServer}
        onHireCleaner={handleHireCleaner}
        onHireAreaStaff={handleHireAreaStaff}
        onClose={() => setHqStaffOpen(false)}
      />

      {/* Army Armory & Final War Modal */}
      <ArmyWarModal
        open={armyOpen}
        cash={hud.cash}
        weaponTier={expansion.armyWeaponTier}
        squadSize={expansion.armySquadSize}
        armorLevel={expansion.armyArmorLevel}
        barracksUnlocked={unlockedSet.has('z5_army_barracks')}
        cityWallUnlocked={unlockedSet.has('z6_city_wall_gate')}
        warPhase={defenseSnap.warPhase}
        onUpgradeWeapon={handleUpgradeWeapon}
        onRecruitSoldier={handleRecruitSoldier}
        onUpgradeArmor={handleUpgradeArmor}
        onStartFinalWar={handleStartFinalWar}
        onGoToGate={() => {
          setArmyOpen(false);
          visitLocation(88, 15, 'G Tie War Gate', true);
        }}
        onClose={() => setArmyOpen(false)}
      />

      {/* Player & Table Upgrades Modal */}
      <UpgradeModal
        open={upgradesOpen}
        cash={hud.cash}
        levels={upgrades}
        scooterOwned={expansion.scooterOwned}
        scooterActive={hud.scooterActive}
        lastSavedText={lastSavedText}
        onBuyUpgrade={handleBuyUpgrade}
        onBuyOrToggleScooter={handleBuyOrToggleScooter}
        onSaveNow={() => {
          persistGame();
          audio.playUpgradeChime();
          setBanner('G TIE PROGRESS SAVED!');
        }}
        onClose={() => setUpgradesOpen(false)}
      />

      {/* Daily Missions Modal */}
      <MissionsModal
        open={missionsOpen}
        stats={expansion.missionStats}
        claimedIds={expansion.claimedMissions}
        stars={expansion.stars}
        onClaim={handleClaimMission}
        onClose={() => setMissionsOpen(false)}
      />

      {/* Offline Earnings Welcome-Back Vault Modal */}
      {offlineVault && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border-2 border-emerald-400 bg-slate-900 p-6 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 inline-block rounded-full bg-emerald-500 px-3 py-1 text-xs font-black text-slate-950">
              G TIE OFFLINE VAULT
            </div>
            <h2 className="text-xl font-black text-white">WELCOME BACK, BOSS!</h2>
            <p className="mt-1 text-xs text-slate-300">
              Your G Tie HQ &amp; city staff kept working for{' '}
              <span className="font-bold text-amber-300">
                {Math.max(1, Math.round(offlineVault.secondsAway / 60))} min
              </span>{' '}
              while you were away.
            </p>
            <div className="my-4 rounded-2xl bg-slate-800 py-3 text-3xl font-black text-emerald-400">
              +{formatMoney(offlineVault.earned)}
            </div>
            <button
              onClick={() => {
                playerRef.current?.addCash(offlineVault.earned);
                audio.playUnlockFanfare(false);
                setOfflineVault(null);
                persistGame();
              }}
              className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-black text-slate-950 shadow hover:bg-emerald-400"
            >
              COLLECT EARNINGS
            </button>
          </div>
        </div>
      )}

      {/* $5 BILLION FINAL WAR VICTORY MODAL */}
      {warVictoryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border-2 border-amber-400 bg-slate-900 p-6 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 inline-block rounded-full bg-amber-400 px-3 py-1 text-xs font-black tracking-widest text-slate-950">
              G TIE • GAMERKIE CHAMPION
            </div>
            <h2 className="text-2xl font-black text-emerald-400">SHADOW CITY CONQUERED!</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Your G Tie Army defeated the Shadow Boss! Both cities now fly the{' '}
              <span className="font-bold text-teal-300">G Tie • Gamerkie</span> banner!
            </p>
            <div className="my-4 rounded-2xl border border-amber-400/50 bg-slate-800 py-3 text-3xl font-black text-amber-300">
              +{formatMoney(FINAL_WAR_REWARD)}
            </div>
            <div className="flex gap-2">
              <button
                onClick={handlePrestigeCityTwo}
                className="flex-1 rounded-xl bg-fuchsia-600 py-2.5 text-xs font-black text-white shadow hover:bg-fuchsia-500"
              >
                Prestige City 2
              </button>
              <button
                onClick={() => setWarVictoryOpen(false)}
                className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-400"
              >
                Keep Ruling
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grand Finale & Prestige City 2 Modal */}
      {finaleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border-2 border-amber-400 bg-slate-900 p-6 text-center text-white shadow-2xl">
            <div className="mx-auto mb-2 inline-block rounded-full bg-amber-400 px-3 py-1 text-xs font-black tracking-widest text-slate-950">
              G TIE CITY OWNER
            </div>
            <h2 className="text-2xl font-black text-emerald-400">
              {expansion.activeCity === 'neon-harbor' ? 'G TIE HARBOR CONQUERED!' : 'WELCOME TO G TIE CITY!'}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Build the <span className="font-bold text-amber-300">G Tie City Wall &amp; War Gate</span> to invade
              Shadow City for $5B, or launch into{' '}
              <span className="font-bold text-sky-300">
                {expansion.activeCity === 'neon-harbor' ? 'G Tie City Prestige+' : 'G Tie City 2: Neon Harbor'}
              </span>{' '}
              with a permanent{' '}
              <span className="font-black text-amber-300">
                {getFameMultiplier(expansion.prestigeLevel + 1).toFixed(1)}x Fame
              </span>
              !
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                onClick={handlePrestigeCityTwo}
                className="w-full rounded-xl bg-fuchsia-600 py-2.5 text-xs font-black text-white shadow hover:bg-fuchsia-500"
              >
                Prestige &rarr; Launch City 2 ({getFameMultiplier(expansion.prestigeLevel + 1).toFixed(1)}x Fame)
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setFinaleOpen(false);
                    setMode('map');
                    setActiveZone(6);
                    desiredTargetRef.current.set(...ZONE_CAMERAS[6].target);
                    desiredZoomRef.current = ZONE_CAMERAS[6].zoom;
                    effectsRef.current?.startFireworksShow(10, new THREE.Vector3(0, 0, -152));
                    audio.playUnlockFanfare(true);
                  }}
                  className="flex-1 rounded-xl bg-amber-400 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300"
                >
                  Fireworks
                </button>
                <button
                  onClick={() => setFinaleOpen(false)}
                  className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-black text-white hover:bg-emerald-500"
                >
                  Keep Playing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigator (Full Map Mode) */}
      {mode === 'map' && (
        <div className="fixed bottom-3 left-1/2 z-20 flex max-w-[96vw] -translate-x-1/2 flex-col items-center gap-1.5 rounded-2xl bg-slate-900/90 p-2 shadow-2xl backdrop-blur">
          <div className="flex flex-wrap justify-center gap-1">
            {([1, 2, 3, 4, 5, 6] as ZoneId[]).map((z) => (
              <button
                key={z}
                onClick={() => jumpToZone(z)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  activeZone === z
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Act {z}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-1 border-t border-slate-700/80 pt-1.5">
            <button
              onClick={() => visitLocation(0, 3.6, 'G Tie Tea Cart', true)}
              className="rounded-lg bg-teal-700 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-teal-600"
            >
              Go: Tea Cart
            </button>
            {INTERACTIVE_BUSINESSES.map((b) => {
              const owned = unlockedSet.has(b.id);
              return (
                <button
                  key={b.id}
                  onClick={() =>
                    visitLocation(
                      b.counterStandPos[0],
                      owned ? b.counterStandPos[1] : b.entityPos[2] + 12,
                      b.name,
                      owned
                    )
                  }
                  className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold transition ${
                    owned
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      : 'bg-slate-800 text-amber-200 hover:bg-slate-700'
                  }`}
                >
                  {owned ? `Go: ${b.shortName}` : `View: ${b.shortName}`}
                </button>
              );
            })}
            <button
              onClick={() => visitLocation(86, 15, 'Shadow War Gate', true)}
              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-extrabold text-white hover:bg-rose-500"
            >
              Go: War Gate
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
