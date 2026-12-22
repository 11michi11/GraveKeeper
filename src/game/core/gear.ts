import {
  FIREARMS,
  KEEPER_BASE_STATS,
  POTIONS,
  RARE_ITEMS,
  type DefenseTrack,
  type DefenseType,
  type FirearmId,
  type OwnedGun,
  type PotionType,
  type RareFirearmId,
  type RareItemId,
  type RareToolId,
  type SkillId,
  type SkillLoadout,
  type WeaponId,
} from '../../data';

/** Everything the Keeper owns or has upgraded during a run, apart from money and graves. */
export interface KeeperGear {
  readonly potions: Readonly<Record<PotionType, number>>;
  /** Every owned gun in the order it was found or bought; never empty. */
  readonly guns: readonly OwnedGun[];
  readonly equippedGunId: number;
  readonly ownedRareTools: readonly RareToolId[];
  readonly defenseUpgrades: Readonly<Record<DefenseType, Readonly<Record<DefenseTrack, number>>>>;
  readonly maxManaLevel: number;
  readonly sacrificialAltarUnlocked: boolean;
  /** Level of every learned skill; skills that are not learned are missing. */
  readonly skillLevels: Readonly<Partial<Record<SkillId, number>>>;
  readonly skillLoadout: SkillLoadout;
  /** A new gun, rare tool, or skill has not been looked at on the Keeper Screen yet. */
  readonly hasUnseenGear: boolean;
}

export function createInitialGear(): KeeperGear {
  return {
    potions: { hp: 0, mana: 0 },
    guns: [{ id: 1, weaponId: 'revolver', level: 1 }],
    equippedGunId: 1,
    ownedRareTools: [],
    defenseUpgrades: {
      iron_spikes: { durability: 1, power: 1 },
      lantern_post: { durability: 1, power: 1 },
    },
    maxManaLevel: 0,
    sacrificialAltarUnlocked: false,
    skillLevels: {},
    skillLoadout: [null, null, null, null],
    hasUnseenGear: false,
  };
}

export function isRareTool(itemId: RareItemId): itemId is RareToolId {
  return RARE_ITEMS[itemId].slot === 'funeral_tool';
}

function isRareFirearm(weaponId: WeaponId): weaponId is RareFirearmId {
  return weaponId in RARE_ITEMS;
}

/** Splits a gun into its base model and, for a dropped gun, the rare variant. */
export function resolveWeapon(weaponId: WeaponId): {
  readonly firearmId: FirearmId;
  readonly rareId: RareFirearmId | null;
  readonly name: string;
} {
  if (isRareFirearm(weaponId)) {
    const rare = RARE_ITEMS[weaponId];
    return { firearmId: rare.baseFirearmId!, rareId: weaponId, name: rare.name };
  }
  return { firearmId: weaponId, rareId: null, name: FIREARMS[weaponId].name };
}

export function getEquippedGun(gear: KeeperGear): OwnedGun {
  return gear.guns.find(({ id }) => id === gear.equippedGunId) ?? gear.guns[0]!;
}

/** Adds a new level 1 gun without equipping it. */
export function addGun<T extends KeeperGear>(gear: T, weaponId: WeaponId): T {
  const id = Math.max(...gear.guns.map((gun) => gun.id)) + 1;
  return { ...gear, guns: [...gear.guns, { id, weaponId, level: 1 }], hasUnseenGear: true };
}

/** Adds a found rare item: another gun, or a rare tool that is not owned yet. */
export function collectRareItem<T extends KeeperGear>(gear: T, itemId: RareItemId): T {
  if (!isRareTool(itemId)) {
    return addGun(gear, itemId);
  }
  return gear.ownedRareTools.includes(itemId)
    ? gear
    : { ...gear, ownedRareTools: [...gear.ownedRareTools, itemId], hasUnseenGear: true };
}

export function getMaxMana(gear: KeeperGear): number {
  return (
    KEEPER_BASE_STATS.baseMaxMana + gear.maxManaLevel * KEEPER_BASE_STATS.maxManaPerLevel
  );
}

/** Drinks a potion, or returns `null` if there is none or it would be wasted. */
export function drinkPotion<T extends KeeperGear>(
  gear: T,
  type: PotionType,
  current: number,
  max: number,
): { readonly gear: T; readonly value: number } | null {
  if (gear.potions[type] < 1 || current >= max) {
    return null;
  }
  return {
    gear: { ...gear, potions: { ...gear.potions, [type]: gear.potions[type] - 1 } },
    value: Math.min(max, current + POTIONS[type].restoreAmount),
  };
}
