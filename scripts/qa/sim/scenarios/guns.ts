/** One shot of each gun into a line of five zombies: damage, pierce, burn. */
import type { WeaponId } from '../../../../src/data';
import type { Scenario, Sim } from '../harness';

/** Lost HP of the Dread Brute in front and the four Shamblers behind it. */
function shoot(sim: Sim, weaponId: WeaponId, level = 1) {
  sim.beginNight(weaponId, level);
  sim.placeKeeper(-230);
  const line = [-130, -90, -50, -10, 30].map((dx, i) =>
    sim.spawn(i === 0 ? 'dread_brute' : 'shambler', dx, 0, { still: true, harmless: true, hp: 1000 }),
  );
  sim.frame();
  const startX = line[0].x;
  sim.aim(0);
  sim.frame();
  sim.aim(null);
  sim.step(0.3);
  const lost = () => line.map((zombie) => 1000 - zombie.hp);
  const direct = lost();
  const pushPx = line[0].x - startX;
  sim.step(2.4);
  return { direct, afterBurn: lost(), pushPx };
}

const scenario: Scenario = async (sim) => {
  const expected: [WeaponId, number, number[]][] = [
    ['revolver', 1, [14, 0, 0, 0, 0]],
    ['revolver', 2, [16, 0, 0, 0, 0]],
    ['silver_revolver', 1, [18, 0, 0, 0, 0]], // +25% against heavies
    ['blunderbuss', 1, [45, 0, 0, 0, 0]], // all 5 pellets
    ['hellfire_blunderbuss', 1, [45, 0, 0, 0, 0]],
    ['crossbow', 1, [34, 34, 34, 0, 0]], // passes through 2
    ['sanctified_crossbow', 1, [34, 34, 34, 34, 34]], // passes through 4
  ];
  const push: Partial<Record<WeaponId, number>> = {};
  for (const [weaponId, level, damage] of expected) {
    const shot = shoot(sim, weaponId, level);
    const name = `${weaponId} Lv ${level}`;
    sim.equal(`${name} damage`, shot.direct, damage);
    push[weaponId] = shot.pushPx;
    // Hellfire burns for 6 per second for 2 s; the others do not burn.
    const burn = weaponId === 'hellfire_blunderbuss' ? 12 : 0;
    sim.equal(`${name} after burning`, shot.afterBurn, damage.map((d) => (d > 0 ? d + burn : 0)));
    sim.check(`${name} pushes`, shot.pushPx > 1, shot.pushPx);
  }
  sim.check('Hellfire pushes harder than the Blunderbuss', push.hellfire_blunderbuss! > push.blunderbuss!, push);

  // Sanctified bolts in lantern light: +20% light and +20% of their own.
  sim.scene.phase = 'day';
  sim.placeDefense('lantern_post');
  sim.equal('sanctified_crossbow in the light', shoot(sim, 'sanctified_crossbow').direct[0], Math.round(34 * 1.2 * 1.2));
};

export default scenario;
