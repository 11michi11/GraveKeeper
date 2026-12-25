import type { GameBridge } from '../../../bridge';
import { KEEPER_BASE_STATS, type DefenseType } from '../../../data';
import { canStartNight, getFuneralDurationHours, isDuskReached } from '../../core/dayLoop';
import { getDefenseCount } from '../../core/defenses';
import { getMaxMana } from '../../core/gear';
import { resolveTargetLightingMood } from '../../core/lighting';
import type { RunState } from './runState';
import type { SkillController } from './SkillController';

/** Pushes the whole run to the HUD. */
export function syncHud(
  bridge: GameBridge,
  run: RunState,
  skills: SkillController,
  activeBuildDefense: DefenseType | null,
  fps: number,
): void {
  const durationHours = getFuneralDurationHours(
    run.day.funeralToolLevel,
    run.day.equippedRareTool,
  );
  const lightingMood = resolveTargetLightingMood(run.phase, run.day.clockHours, run.devLighting);

  bridge.updateHud({
    phase: run.phase,
    dayNumber: run.day.dayNumber,
    nightsSurvived: run.day.nightsSurvived,
    clockHours: run.day.clockHours,
    funeralsDoneToday: run.day.funeralsDoneToday,
    unlockedZone: run.day.unlockedZone,
    unlockedZones: Array.from(run.unlockedZones),
    hp: run.keeper.hp,
    maxHp: KEEPER_BASE_STATS.baseHp,
    mana: run.keeper.mana,
    maxMana: getMaxMana(run.day),
    shieldHp: Math.ceil(skills.shieldHp),
    potions: run.day.potions,
    hasUnseenGear: run.day.hasUnseenGear,
    skillSlots: [skills.hudSlot(0), skills.hudSlot(1), skills.hudSlot(2), skills.hudSlot(3)],
    gold: run.day.wallet.gold,
    faith: run.day.wallet.faith,
    relics: run.day.wallet.relics,
    zombiesRemaining: run.zombiesRemaining,
    canStartNight: canStartNight(run.day.funeralsDoneToday, run.day.graves.size),
    isDusk: isDuskReached(run.day.clockHours, durationHours),
    lightingMood,
    devLightingOverride: run.devLighting,
    activeBuildDefense,
    defenseInventory: {
      iron_spikes: getDefenseCount(run.day.defenseInventory, 'iron_spikes'),
      lantern_post: getDefenseCount(run.day.defenseInventory, 'lantern_post'),
    },
    fps,
  });
}
