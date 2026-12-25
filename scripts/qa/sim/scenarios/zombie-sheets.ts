/** Which walking sheet each zombie type is drawn with, and that it walks in all 4 directions. */
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const texture = (zombie: any) => zombie.sprite.texture.key;
  const animation = (zombie: any) => zombie.sprite.anims.currentAnim?.key;

  sim.beginNight();
  sim.placeKeeper(0);
  const calm = () => (sim.scene.keeperHp = 100);
  const ghouls = {
    right: sim.spawn('ghoul', -170, 0, { harmless: true }),
    left: sim.spawn('ghoul', 170, 0, { harmless: true }),
    down: sim.spawn('ghoul', 0, -110, { harmless: true }),
    up: sim.spawn('ghoul', 0, 110, { harmless: true }),
  };
  const others = [
    sim.spawn('shambler', -230, 0, { harmless: true }),
    sim.spawn('shambler', 230, 0, { harmless: true }),
  ];
  sim.step(0.35, calm);
  for (const [facing, ghoul] of Object.entries(ghouls)) {
    sim.equal(`the Ghoul has its own sheet (${facing})`, texture(ghoul), 'zombie_ghoul_sheet');
    sim.equal(`and walks ${facing}`, animation(ghoul), `zombie_ghoul_walk_${facing}`);
  }
  sim.equal('its colours are not tinted', ghouls.left.sprite.tintTopLeft, 0xffffff);
  sim.equal('the Shambler keeps its sheet', texture(others[0]), 'zombie_shambler_sheet');
  await sim.snapshot('ghouls');
};

export default scenario;
