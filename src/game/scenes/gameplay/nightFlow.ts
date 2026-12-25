import type { GameBridge } from '../../../bridge';
import { KEEPER_BASE_STATS, RARE_ITEMS } from '../../../data';
import type { InputManager } from '../../../input';
import { canStartNight, startNextDay } from '../../core/dayLoop';
import { burnLanternsAtDawn, wearDefenses, type DefenseWearResult } from '../../core/defenses';
import { collectRareItem, getMaxMana } from '../../core/gear';
import { recordRunOutcome } from '../../core/loot';
import type { GraveyardRenderer } from '../../map/GraveyardRenderer';
import type { NightCombatManager, NightCombatTickResult } from '../../systems/NightCombatManager';
import type { KeeperView } from './KeeperView';
import { getMaxUnlockedZone, type RunState } from './runState';
import type { SkillController } from './SkillController';

/** What the night flow asks the scene to do. */
export interface NightFlowActions {
  syncHud(): void;
  exitBuildMode(): void;
  applyDefenseWear(wear: DefenseWearResult): void;
}

/** From the Chapel Bell to the next Dawn, or to the end of the run. */
export class NightFlow {
  constructor(
    private readonly run: RunState,
    private readonly bridge: GameBridge,
    private readonly nightCombat: NightCombatManager,
    private readonly inputManager: InputManager,
    private readonly mapRenderer: GraveyardRenderer,
    private readonly view: KeeperView,
    private readonly skills: SkillController,
    private readonly actions: NightFlowActions,
  ) {}

  beginNight(): void {
    if (this.run.phase !== 'day') {
      return;
    }
    if (!canStartNight(this.run.day.funeralsDoneToday, this.run.day.graves.size)) {
      this.bridge.pushToast(
        'Perform at least 1 funeral before beginning the night.',
        'danger',
      );
      return;
    }

    this.actions.exitBuildMode();
    this.mapRenderer.clearHighlight();
    this.bridge.setDialog(null);

    const activeGraves = [...this.run.day.graves.values()].filter((g) => !g.consecrated);
    if (activeGraves.length === 0) {
      this.completeDawn(true);
      return;
    }

    this.run.devLighting = null;
    this.skills.reset();
    this.run.phase = 'night';
    this.run.keeper.hp = KEEPER_BASE_STATS.baseHp;
    this.run.keeper.mana = getMaxMana(this.run.day);
    this.run.zombiesRemaining = activeGraves.length;
    this.view.setHurt(0, 0);
    this.inputManager.setPhase('night');
    this.nightCombat.beginNight(
      activeGraves,
      this.run.day.unlockedZone,
      this.run.unlockedZones,
    );

    this.bridge.pushToast(
      `Night ${this.run.day.dayNumber} begins — ${activeGraves.length} risen dead approach!`,
      'danger',
    );
    this.actions.syncHud();
  }

  /** Applies one combat frame to the run. On death or Dawn the night is already closed. */
  applyTick(result: NightCombatTickResult, time: number): 'alive' | 'dead' | 'dawn' {
    this.run.keeper.x = result.keeperX;
    this.run.keeper.y = result.keeperY;
    this.view.setHurt(result.keeperIframeSec, time);

    let hudDirty = false;
    if (result.keeperDamageTaken > 0) {
      const hpDamage = this.skills.absorb(result.keeperDamageTaken);
      this.run.keeper.hp = Math.max(0, this.run.keeper.hp - hpDamage);
      hudDirty = true;
    }
    if (result.keeperHealedHp > 0 && this.run.keeper.hp > 0) {
      this.run.keeper.hp = Math.min(
        KEEPER_BASE_STATS.baseHp,
        this.run.keeper.hp + result.keeperHealedHp,
      );
      hudDirty = true;
    }
    if (result.relicsCollected > 0) {
      this.run.day = {
        ...this.run.day,
        wallet: {
          ...this.run.day.wallet,
          relics: this.run.day.wallet.relics + result.relicsCollected,
        },
      };
      this.bridge.pushToast(
        `+${result.relicsCollected} Relic${result.relicsCollected === 1 ? '' : 's'}`,
        'gold',
      );
      hudDirty = true;
    }
    for (const rareId of result.rareItemsCollected) {
      this.run.day = collectRareItem(this.run.day, rareId);
      this.bridge.pushToast(`Rare Drop: ${RARE_ITEMS[rareId].name}!`, 'gold');
      hudDirty = true;
    }
    if (result.spikeWear.size > 0) {
      this.actions.applyDefenseWear(wearDefenses(this.run.day, result.spikeWear));
    }
    if (result.zombiesSlainThisTick > 0) {
      this.run.stats.zombiesSlain += result.zombiesSlainThisTick;
    }
    if (result.zombiesRemaining !== this.run.zombiesRemaining) {
      this.run.zombiesRemaining = result.zombiesRemaining;
      hudDirty = true;
    }

    if (this.run.keeper.hp <= 0) {
      this.view.sync(this.run.keeper.x, this.run.keeper.y);
      this.view.playAnim(this.run.keeper.facing, false);
      this.view.clearOverlays();
      this.actions.syncHud();
      this.gameOver();
      return 'dead';
    }

    if (result.dawnReady) {
      this.view.sync(this.run.keeper.x, this.run.keeper.y);
      this.completeDawn(false);
      return 'dawn';
    }

    if (hudDirty) {
      this.actions.syncHud();
    }
    return 'alive';
  }

  completeDawn(peaceful: boolean): void {
    this.nightCombat.reset();
    this.skills.reset();
    const nextDay = startNextDay(
      this.run.day.dayNumber,
      this.run.day.nightsSurvived,
      this.run.day.graves.size,
    );
    this.run.day = {
      ...this.run.day,
      dayNumber: nextDay.dayNumber,
      nightsSurvived: nextDay.nightsSurvived,
      clockHours: nextDay.clockHours,
      funeralsDoneToday: nextDay.funeralsDoneToday,
    };
    const burned = burnLanternsAtDawn(this.run.day);
    this.actions.applyDefenseWear(burned);
    this.run.phase = 'day';
    this.run.keeper.hp = KEEPER_BASE_STATS.baseHp;
    this.run.keeper.mana = getMaxMana(this.run.day);
    this.run.zombiesRemaining = 0;
    this.view.setHurt(0, 0);
    this.inputManager.setPhase('day');

    this.bridge.pushToast(
      peaceful
        ? 'All graves are consecrated — Night passes peacefully!'
        : `Dawn breaks — Night ${nextDay.nightsSurvived} survived!`,
      'gold',
    );
    if (burned.destroyedKeys.length > 0) {
      const count = burned.destroyedKeys.length;
      this.bridge.pushToast(`${count} Lantern Post${count === 1 ? '' : 's'} burned out.`, 'info');
    }
    this.actions.syncHud();
  }

  gameOver(): void {
    this.nightCombat.reset();
    this.view.setHurt(0, 0);
    this.run.zombiesRemaining = 0;
    this.inputManager.setEnabled(false);

    const outcome = recordRunOutcome(this.run.day.nightsSurvived);
    this.bridge.setRecords(
      outcome.records.bestNightsSurvived,
      this.bridge.getState().hasSavedRun,
    );
    this.bridge.setScreen('gameover');
    this.bridge.setDialog({
      kind: 'gameOver',
      nightsSurvived: this.run.day.nightsSurvived,
      isNewBest: outcome.isNewBest,
      totalFunerals: this.run.stats.totalFunerals,
      gravesConsecrated: this.run.stats.gravesConsecrated,
      zombiesSlain: this.run.stats.zombiesSlain,
      zonesUnlocked: getMaxUnlockedZone(this.run),
    });
  }
}
