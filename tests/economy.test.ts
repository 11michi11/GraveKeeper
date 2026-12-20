import { describe, expect, it } from 'vitest';
import type { ZoneId } from '../src/data';
import {
  applyConsecrationEconomy,
  applyFuneralEconomy,
  calculateFuneralPayout,
  canAffordConsecration,
  canAffordFuneralOptions,
  canAffordPlotTier,
  getPlotTierConfig,
  type ResourceWallet,
} from '../src/game/core/economy';

describe('economy simulation', () => {
  it('returns accurate 5-tier PlotTier configurations from data', () => {
    expect(getPlotTierConfig(1)).toEqual({
      tier: 1,
      name: 'Earth Grave',
      unlockZone: 1,
      goldCost: 0,
      hpWeakeningPct: 0,
      dmgWeakeningPct: 0,
      speedWeakeningPct: 0,
      weakeningLabel: 'Standard burial',
    });
    expect(getPlotTierConfig(2)).toEqual({
      tier: 2,
      name: 'Stone Headstone',
      unlockZone: 2,
      goldCost: 25,
      hpWeakeningPct: 0.15,
      dmgWeakeningPct: 0.1,
      speedWeakeningPct: 0.08,
      weakeningLabel: 'Slightly weakens the risen dead',
    });
    expect(getPlotTierConfig(3)).toEqual({
      tier: 3,
      name: 'Stone Tomb',
      unlockZone: 3,
      goldCost: 55,
      hpWeakeningPct: 0.3,
      dmgWeakeningPct: 0.2,
      speedWeakeningPct: 0.16,
      weakeningLabel: 'Considerably weakens the risen dead',
    });
    expect(getPlotTierConfig(4)).toEqual({
      tier: 4,
      name: 'Reinforced Crypt',
      unlockZone: 4,
      goldCost: 95,
      hpWeakeningPct: 0.45,
      dmgWeakeningPct: 0.3,
      speedWeakeningPct: 0.24,
      weakeningLabel: 'Significantly weakens the risen dead',
    });
    expect(getPlotTierConfig(5)).toEqual({
      tier: 5,
      name: 'Hallowed Vault',
      unlockZone: 5,
      goldCost: 150,
      hpWeakeningPct: 0.6,
      dmgWeakeningPct: 0.4,
      speedWeakeningPct: 0.32,
      weakeningLabel: 'Massively weakens the risen dead',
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

  it('enforces the Global Upfront Resource Rule for Gold during funerals', () => {
    // 10G upfront + 30G Zone 1 reward = 40G >= 25G, MUST still FAIL because Gold is checked upfront!
    const shortGold: ResourceWallet = { gold: 10, faith: 0, relics: 0 };
    expect(canAffordPlotTier(shortGold.gold, 1)).toBe(true);
    expect(canAffordPlotTier(shortGold.gold, 2)).toBe(false);
    expect(canAffordFuneralOptions(shortGold, 1, 2, 'none')).toBe(false);

    const tier2Reject = applyFuneralEconomy(shortGold, 1, 2, 'none', null);
    expect(tier2Reject.ok).toBe(false);
    expect(shortGold).toEqual({ gold: 10, faith: 0, relics: 0 });

    // Tier 1 (0G) succeeds and awards +30G / +15 Faith
    const burial1 = applyFuneralEconomy(shortGold, 1, 1, 'none', null);
    expect(burial1.ok).toBe(true);
    if (!burial1.ok) return;
    expect(burial1.goldSpent).toBe(0);
    expect(burial1.goldEarned).toBe(30);
    expect(burial1.faithSpent).toBe(0);
    expect(burial1.faithEarned).toBe(15);
    expect(burial1.relicsSpent).toBe(0);
    expect(burial1.wallet).toEqual({ gold: 40, faith: 15, relics: 0 });

    // Now at 40G upfront, Tier 2 (25G) succeeds -> 40 - 25 + 30 = 45G
    expect(canAffordFuneralOptions(burial1.wallet, 1, 2, 'none')).toBe(true);
    const burial2 = applyFuneralEconomy(burial1.wallet, 1, 2, 'none', null);
    expect(burial2.ok).toBe(true);
    if (!burial2.ok) return;
    expect(burial2.goldSpent).toBe(25);
    expect(burial2.goldEarned).toBe(30);
    expect(burial2.wallet).toEqual({ gold: 45, faith: 30, relics: 0 });
  });

  it('enforces the Global Upfront Resource Rule for Faith consecration during funerals', () => {
    // Zone 1: +15 Faith reward, 35 Faith consecration cost.
    // 25 Faith + 15 reward = 40 >= 35, MUST FAIL because player didn't have 35 upfront!
    const shortFaith: ResourceWallet = { gold: 0, faith: 25, relics: 0 };
    expect(canAffordFuneralOptions(shortFaith, 1, 1, 'faith')).toBe(false);
    const failFaith = applyFuneralEconomy(shortFaith, 1, 1, 'faith', null);
    expect(failFaith.ok).toBe(false);
    expect(shortFaith.faith).toBe(25);

    // At 35 Faith upfront, succeeds and ends at 35 - 35 + 15 = 15 Faith!
    const exactFaith: ResourceWallet = { gold: 0, faith: 35, relics: 0 };
    expect(canAffordFuneralOptions(exactFaith, 1, 1, 'faith')).toBe(true);
    const okFaith = applyFuneralEconomy(exactFaith, 1, 1, 'faith', null);
    expect(okFaith.ok).toBe(true);
    if (!okFaith.ok) return;
    expect(okFaith.faithSpent).toBe(35);
    expect(okFaith.faithEarned).toBe(15);
    expect(okFaith.relicsSpent).toBe(0);
    expect(okFaith.wallet).toEqual({ gold: 30, faith: 15, relics: 0 });
  });

  it('validates Relic consumption during funerals and applies gilded_shovel payout bonus', () => {
    const noRelics: ResourceWallet = { gold: 55, faith: 10, relics: 0 };
    expect(canAffordFuneralOptions(noRelics, 2, 3, 'relic')).toBe(false);
    const failRelic = applyFuneralEconomy(noRelics, 2, 3, 'relic', 'gilded_shovel');
    expect(failRelic.ok).toBe(false);

    const withRelics: ResourceWallet = { gold: 55, faith: 10, relics: 2 };
    expect(canAffordFuneralOptions(withRelics, 2, 3, 'relic')).toBe(true);
    const okRelic = applyFuneralEconomy(withRelics, 2, 3, 'relic', 'gilded_shovel');
    expect(okRelic.ok).toBe(true);
    if (!okRelic.ok) return;

    expect(okRelic.goldSpent).toBe(55);
    expect(okRelic.goldEarned).toBe(48); // 40 * 1.2
    expect(okRelic.faithSpent).toBe(0);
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
