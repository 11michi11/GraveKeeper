/** The Sacrificial Altar is opened at the altar itself and then trades Relics for Faith. */
import { SACRIFICIAL_ALTAR_CONFIG, type ShopAction } from '../../../../src/data';
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const { unlockFaithCost, faithPerRelic } = SACRIFICIAL_ALTAR_CONFIG;
  const shop = (action: ShopAction) => sim.go({ type: 'SHOP_ACTION', action });
  const wallet = () => sim.run().wallet;

  sim.give({ wallet: { gold: 0, faith: unlockFaithCost - 1, relics: 3 } });
  sim.openStation('sacrificial_altar');
  shop({ kind: 'sacrifice_relics', count: 1 });
  sim.equal('a closed altar takes no Relics', wallet().relics, 3);
  shop({ kind: 'unlock_sacrificial_altar' });
  sim.check('too little Faith does not open it', !sim.run().sacrificialAltarUnlocked);

  sim.give({ wallet: { gold: 0, faith: unlockFaithCost, relics: 3 } });
  shop({ kind: 'unlock_sacrificial_altar' });
  sim.equal(
    'the same dialog is open and shows the altar open',
    [sim.dialog()?.stationId, sim.dialog()?.run.sacrificialAltarUnlocked, wallet().faith],
    ['sacrificial_altar', true, 0],
  );
  shop({ kind: 'sacrifice_relics', count: 1 });
  shop({ kind: 'sacrifice_relics', count: 2 });
  sim.equal('Relics became Faith', [wallet().relics, wallet().faith], [0, 3 * faithPerRelic]);
  shop({ kind: 'sacrifice_relics', count: 1 });
  sim.equal('no Relics, no Faith', wallet().faith, 3 * faithPerRelic);
};

export default scenario;
