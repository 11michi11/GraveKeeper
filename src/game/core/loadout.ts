import type { GearAction, SkillId, SkillLoadout, SkillSlotIndex } from '../../data';
import type { DaySimulationState } from './graves';

/**
 * Puts a skill into a slot. If the skill already is in another slot, the two slots swap;
 * if it already is in this slot, the slot becomes empty.
 */
function placeSkill(
  loadout: SkillLoadout,
  slotIndex: SkillSlotIndex,
  skillId: SkillId,
): SkillLoadout {
  const occupant = loadout[slotIndex];
  const next = loadout.map((id, i) => {
    if (i === slotIndex) {
      return occupant === skillId ? null : skillId;
    }
    return id === skillId ? occupant : id;
  });
  return next as unknown as SkillLoadout;
}

/** Changes what the Keeper uses. Returns null if the item or skill is not theirs to use. */
export function applyGearAction(
  state: DaySimulationState,
  action: GearAction,
): DaySimulationState | null {
  switch (action.kind) {
    case 'equip_gun':
      return state.guns.some(({ id }) => id === action.gunId)
        ? { ...state, equippedGunId: action.gunId }
        : null;
    case 'equip_rare_tool':
      return action.itemId === null || state.ownedRareTools.includes(action.itemId)
        ? { ...state, equippedRareTool: action.itemId }
        : null;
    case 'place_skill':
      return state.skillLevels[action.skillId] === undefined
        ? null
        : {
            ...state,
            skillLoadout: placeSkill(state.skillLoadout, action.slotIndex, action.skillId),
          };
  }
}
