/** Buying, selling, equipping, refusals, and the view-only Keeper Screen at night. */
import { DEFENSES, FUNERAL_TOOLS, POTIONS, type ItemRef, type ShopAction } from '../../../../src/data';
import { collectRareItem } from '../../../../src/game/core/gear';
import { getSellPrice } from '../../../../src/game/core/inventory';
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const shop = (action: ShopAction) => sim.go({ type: 'SHOP_ACTION', action });
  const wallet = (gold: number) => sim.give({ wallet: { gold, faith: 500, relics: 5 } });
  const gold = () => sim.run().wallet.gold;

  // A funeral takes as long as the spade in use needs, also after going back to the own one.
  const funeralHours = (plot: number, itemId: 'blessed_spade' | null) => {
    sim.go({ type: 'OPEN_PLAYER_SCREEN' });
    sim.go({ type: 'GEAR_ACTION', action: { kind: 'equip_rare_tool', itemId } });
    sim.go({ type: 'CLOSE_DIALOG' });
    const before = sim.run().clockHours;
    sim.funeral(plot);
    return sim.run().clockHours - before;
  };
  sim.give({ ownedRareTools: ['blessed_spade'] });
  sim.equal(
    'funeral hours with a rare spade, then the own one',
    [funeralHours(0, 'blessed_spade'), funeralHours(1, null)],
    [3.5, FUNERAL_TOOLS[0]!.hoursPerFuneral],
  );
  sim.give({ graves: new Map(), clockHours: 8, funeralsDoneToday: 0, ownedRareTools: [] });

  wallet(1000);
  for (const item of ['silver_revolver', 'silver_revolver', 'blessed_spade', 'hellfire_blunderbuss'] as const) {
    sim.scene.dayState = collectRareItem(sim.run(), item);
  }
  sim.give({});
  sim.check('new gear puts a dot on the Keeper button', sim.hud().hasUnseenGear);

  // Keeper Screen by day.
  sim.go({ type: 'OPEN_PLAYER_SCREEN' });
  sim.equal('day Keeper Screen', [sim.dialog()?.kind, sim.dialog()?.canChange], ['player', true]);
  sim.check('opening it clears the dot', !sim.hud().hasUnseenGear);
  const hellfire = sim.run().guns.find((g: any) => g.weaponId === 'hellfire_blunderbuss').id;
  sim.go({ type: 'GEAR_ACTION', action: { kind: 'equip_gun', gunId: hellfire } });
  sim.go({ type: 'GEAR_ACTION', action: { kind: 'equip_rare_tool', itemId: 'blessed_spade' } });
  sim.equal('equipped gun', sim.run().equippedGunId, hellfire);
  sim.equal('equipped spade', sim.run().equippedRareTool, 'blessed_spade');
  sim.equal('dialog shows the change', sim.dialog().run.equippedGunId, hellfire);
  shop({ kind: 'buy_potion', potionType: 'hp' });
  sim.equal('no buying outside a shop', [sim.run().potions.hp, gold()], [0, 1000]);
  sim.go({ type: 'CLOSE_DIALOG' });

  sim.openStation('blacksmith');
  sim.go({ type: 'OPEN_PLAYER_SCREEN' });
  sim.equal('no Keeper Screen over a shop', sim.dialog().kind, 'station');

  // Buying.
  const spent = (action: ShopAction) => {
    const before = gold();
    shop(action);
    return before - gold();
  };
  sim.equal('spikes price', spent({ kind: 'buy_defense', defenseType: 'iron_spikes' }), DEFENSES.iron_spikes.prices[0]);
  sim.equal('lantern price', spent({ kind: 'buy_defense', defenseType: 'lantern_post' }), DEFENSES.lantern_post.prices[0]);
  sim.equal('potion price', spent({ kind: 'buy_potion', potionType: 'hp' }), POTIONS.hp.goldCost);
  sim.equal('spade price', spent({ kind: 'upgrade_item', item: { kind: 'own_spade' } }), FUNERAL_TOOLS[1]!.goldCost);
  sim.equal(
    'bought items',
    [sim.run().defenseInventory, sim.run().potions.hp, sim.run().funeralToolLevel],
    [{ iron_spikes: [1, 0, 0, 0, 0], lantern_post: [1, 0, 0, 0, 0] }, 1, 1],
  );
  sim.equal('HUD and dialog follow', [sim.hud().gold, sim.dialog().run.wallet.gold], [gold(), gold()]);

  // Selling and refusals.
  const spare = sim.run().guns.find((g: any) => g.weaponId === 'silver_revolver');
  const count = sim.run().guns.length;
  const sell = (item: ItemRef): ShopAction => ({ kind: 'sell_item', item });
  const price = getSellPrice(sim.run(), { kind: 'gun', gunId: spare.id });
  sim.equal('sale pays half', [price, -spent(sell({ kind: 'gun', gunId: spare.id }))], [100, 100]);
  sim.equal('sold gun is gone', sim.run().guns.length, count - 1);
  sim.equal(
    'spikes sell for half the shop price',
    -spent(sell({ kind: 'defense', defenseType: 'iron_spikes', level: 1 })),
    17,
  );
  sim.equal('sold spikes are gone', sim.run().defenseInventory.iron_spikes, [0, 0, 0, 0, 0]);

  const refused = (label: string, action: ShopAction) => {
    const before = JSON.stringify([sim.run().wallet, sim.run().guns, sim.run().potions]);
    sim.bridge.clearToasts(); // the same message is not added twice
    shop(action);
    sim.equal(`${label}: nothing changes`, JSON.stringify([sim.run().wallet, sim.run().guns, sim.run().potions]), before);
    sim.check(`${label}: a red toast says why`, sim.toast()?.tone === 'danger', sim.toast());
  };
  refused('selling the gun in use', sell({ kind: 'gun', gunId: hellfire }));
  refused('selling the first Revolver', sell({ kind: 'gun', gunId: 1 }));
  refused('selling the own spade', sell({ kind: 'own_spade' }));
  refused('selling the rare spade in use', sell({ kind: 'rare_spade', itemId: 'blessed_spade' }));
  refused('buying a locked gun', { kind: 'buy_weapon', weaponId: 'crossbow' });
  wallet(0);
  refused('buying without money', { kind: 'buy_potion', potionType: 'mana' });
  sim.go({ type: 'GEAR_ACTION', action: { kind: 'equip_gun', gunId: 1 } });
  sim.equal('no equipping in a shop', sim.run().equippedGunId, hellfire);
  sim.go({ type: 'CLOSE_DIALOG' });

  // Night: the screen is view-only and freezes the fight.
  sim.placeKeeper(-200);
  sim.beginNight();
  const zombie = sim.spawn('shambler', 100);
  sim.step(0.2);
  sim.go({ type: 'OPEN_PLAYER_SCREEN' });
  sim.equal('night Keeper Screen', sim.dialog()?.canChange, false);
  const frozenAt = zombie.x;
  sim.step(1);
  sim.equal('zombies wait while it is open', zombie.x, frozenAt);
  sim.go({ type: 'GEAR_ACTION', action: { kind: 'equip_gun', gunId: 1 } });
  sim.equal('no equipping at night', sim.run().equippedGunId, hellfire);
  sim.go({ type: 'CLOSE_DIALOG' });
  sim.step(0.5);
  sim.check('zombies move again after closing', zombie.x < frozenAt - 3, frozenAt - zombie.x);

  const owned = sim.run().guns.length;
  sim.night.loot.spawnPickup('rare_item', sim.scene.playerX, sim.scene.playerY, 'hellfire_blunderbuss');
  sim.step(0.3);
  sim.equal('a gun found at night is kept', sim.run().guns.length, owned + 1);
  sim.equal('but not equipped', sim.run().equippedGunId, hellfire);
  sim.check('and puts the dot back', sim.hud().hasUnseenGear);
};

export default scenario;
