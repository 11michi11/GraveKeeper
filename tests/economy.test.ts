import { describe, expect, it } from 'vitest';
import type { ZoneId } from '../src/data';
import {
  applyConsecrationEconomy,
  applyFuneralEconomy,
  calculateFuneralPayout,
  canAffordConsecration,
  canAffordPlotTier,
  getPlotTierConfig,
  type ResourceWallet,
} from '../src/game/core/economy';

describe('economy simulation', () => {
  it('returns accurate PlotTier configurations from data', () => {
    expect(getPlotTierConfig(1)).toMatchObject({
      tier: 1,
      unlockZone: 1,
      goldCost: 0,
      hpWeakeningPct: 0,
      dmgWeakeningPct: 0,
    });
    expect(getPlotTierConfig(2)).toMatchObject({
      tier: 2,
      unlockZone: 1,
      goldCost: 25,
      hpWeakeningPct: 0.2,
      dmgWeakeningPct: 0.15,
    });
    expect(getPlotTierConfig(3)).toMatchObject({
      tier: 3,
      unlockZone: 2,
      goldCost: 60,
      hpWeakeningPct: 0.4,
      dmgWeakeningPct: 0.3,
    });
  });

  it('calculates base funeral payouts across Zones 1-5 and applies +20% for gilded_shovel', () => {
    const expectedBase: Record<ZoneId, { gold: number; faith: number }> = {
      1: { gold: 30, faith: 15 },
      2: { gold: 40, faith: 20 },
      3: { gold: 50, faith: 25 },
      4: { gold: 60, faith: 30 },
      5: { gold: 70, faith: 35 },
    };

    for (const zoneId of [1, 2, 3, 4, 5] as const) {
      const base = calculateFuneralPayout(zoneId, null);
      expect(base).toEqual({
        goldReward: expectedBase[zoneId].gold,
        faithReward: expectedBase[zoneId].faith,
      });

      const blessed = calculateFuneralPayout(zoneId, 'blessed_spade');
      expect(blessed).toEqual(base);

      const firearmRare = calculateFuneralPayout(zoneId, 'silver_revolver');
      expect(firearmRare).toEqual(base);

      const gilded = calculateFuneralPayout(zoneId, 'gilded_shovel');
      expect(gilded).toEqual({
        goldReward: Math.round(expectedBase[zoneId].gold * 1.2),
        faithReward: Math.round(expectedBase[zoneId].faith * 1.2),
      });
    }
  });

  it('enforces strict upfront Gold payment on Day 1 burial #1 and allows Tier 2 on burial #2', () => {
    const startWallet: ResourceWallet = { gold: 0, faith: 0, relics: 0 };

    // Burial #1 at 0G: cannot afford Tier 2 (25G) even though Zone 1 pays 30G
    expect(canAffordPlotTier(startWallet.gold, 1)).toBe(true);
    expect(canAffordPlotTier(startWallet.gold, 2)).toBe(false);
    expect(canAffordPlotTier(startWallet.gold, 3)).toBe(false);

    const tier2Reject = applyFuneralEconomy(startWallet, 1, 2, false, null);
    expect(tier2Reject.ok).toBe(false);
    // Wallet unchanged
    expect(startWallet).toEqual({ gold: 0, faith: 0, relics: 0 });

    // Burial #1 with Tier 1 (0G): succeeds, earns +30G / +15 Faith
    const burial1 = applyFuneralEconomy(startWallet, 1, 1, false, null);
    expect(burial1.ok).toBe(true);
    if (!burial1.ok) return;

    expect(burial1.goldSpent).toBe(0);
    expect(burial1.goldEarned).toBe(30);
    expect(burial1.faithEarned).toBe(15);
    expect(burial1.relicsSpent).toBe(0);
    expect(burial1.wallet).toEqual({ gold: 30, faith: 15, relics: 0 });

    // Burial #2 at 30G: now affords Tier 2 (25G upfront), net +5G -> 35G total, 30 Faith
    expect(canAffordPlotTier(burial1.wallet.gold, 2)).toBe(true);
    const burial2 = applyFuneralEconomy(burial1.wallet, 1, 2, false, null);
    expect(burial2.ok).toBe(true);
    if (!burial2.ok) return;

    expect(burial2.goldSpent).toBe(25);
    expect(burial2.goldEarned).toBe(30);
    expect(burial2.faithEarned).toBe(15);
    expect(burial2.wallet).toEqual({ gold: 35, faith: 30, relics: 0 });
  });

  it('validates Relic consumption during funerals and applies gilded_shovel payout bonus', () => {
    const noRelics: ResourceWallet = { gold: 60, faith: 10, relics: 0 };
    const failRelic = applyFuneralEconomy(noRelics, 2, 3, true, 'gilded_shovel');
    expect(failRelic.ok).toBe(false);

    const withRelics: ResourceWallet = { gold: 60, faith: 10, relics: 2 };
    const okRelic = applyFuneralEconomy(withRelics, 2, 3, true, 'gilded_shovel');
    expect(okRelic.ok).toBe(true);
    if (!okRelic.ok) return;

    expect(okRelic.goldSpent).toBe(60);
    expect(okRelic.goldEarned).toBe(48); // 40 * 1.2
    expect(okRelic.faithEarned).toBe(24); // 20 * 1.2
    expect(okRelic.relicsSpent).toBe(1);
    expect(okRelic.wallet).toEqual({ gold: 48, faith: 34, relics: 1 });
  });

  it('validates and applies Faith (35/45/55/65/75) and Relic (1) consecration costs per zone', () => {
    const expectedCosts: Record<ZoneId, number> = {
      1: 35,
      2: 45,
      3: 55,
      4: 65,
      5: 75,
    };

    for (const zoneId of [1, 2, 3, 4, 5] as const) {
      const cost = expectedCosts[zoneId];
      const justShort: ResourceWallet = { gold: 100, faith: cost - 1, relics: 0 };
      expect(canAffordConsecration(justShort, zoneId, 'faith')).toBe(false);
      expect(canAffordConsecration(justShort, zoneId, 'relic')).toBe(false);
      expect(applyConsecrationEconomy(justShort, zoneId, 'faith').ok).toBe(false);
      expect(applyConsecrationEconomy(justShort, zoneId, 'relic').ok).toBe(false);

      const exactFaith: ResourceWallet = { gold: 100, faith: cost, relics: 0 };
      expect(canAffordConsecration(exactFaith, zoneId, 'faith')).toBe(true);
      const faithRes = applyConsecrationEconomy(exactFaith, zoneId, 'faith');
      expect(faithRes.ok).toBe(true);
      if (!faithRes.ok) continue;
      expect(faithRes.faithSpent).toBe(cost);
      expect(faithRes.relicsSpent).toBe(0);
      expect(faithRes.wallet).toEqual({ gold: 100, faith: 0, relics: 0 });
    }

    const withRelic: ResourceWallet = { gold: 50, faith: 0, relics: 1 };
    expect(canAffordConsecration(withRelic, 5, 'relic')).toBe(true);
    const relicRes = applyConsecrationEconomy(withRelic, 5, 'relic');
    expect(relicRes.ok).toBe(true);
    if (!relicRes.ok) return;
    expect(relicRes.faithSpent).toBe(0);
    expect(relicRes.relicsSpent).toBe(1);
    expect(relicRes.wallet).toEqual({ gold: 50, faith: 0, relics: 0 });
  });
});
