import { describe, it, expect } from 'vitest';
import {
  computeAvailableStock,
  computeBundleAvailability,
  computeOrderTotals,
  checkReturnEligibility,
  computeProjectedDemand,
} from './rules';
import { createSeedData } from '../data/seed';

describe('LEO BookVerse business rules', () => {
  it('computes available stock correctly and clamps at 0', () => {
    expect(computeAvailableStock({ onHand: 85, reserved: 20, damaged: 2 })).toBe(63);
    expect(computeAvailableStock({ onHand: 5, reserved: 6, damaged: 1 })).toBe(0);
  });

  it('calculates complete vs mandatory-only bundle availability', () => {
    const seed = createSeedData();
    const bl = seed.booklists[0]; // Vidya Mandir Class 10
    const summary = computeBundleAvailability(bl.components, seed.catalogue, seed.stock, 'br-myl');
    // Tamil text (itm-04) in MYL has 22 onHand, 10 reserved, 0 damaged = 12 available
    expect(summary.maxCompleteBundles).toBe(12);
    expect(summary.maxMandatoryBundles).toBe(12);
    expect(summary.bottleneckTitles[0]).toContain('Tamizh');
  });

  it('calculates order totals with discount, GST, and skipped optional lines', () => {
    const totals = computeOrderTotals([
      {
        id: '1',
        kind: 'item',
        itemId: 'itm-01',
        quantity: 2,
        reservedQty: 0,
        fulfilledQty: 0,
        unitPrice: 400,
        discountPercent: 10,
        taxRate: 0,
      },
      {
        id: '2',
        kind: 'item',
        itemId: 'itm-11',
        quantity: 1,
        reservedQty: 0,
        fulfilledQty: 0,
        unitPrice: 200,
        discountPercent: 0,
        taxRate: 12,
      },
      {
        id: '3',
        kind: 'item',
        itemId: 'itm-12',
        quantity: 1,
        reservedQty: 0,
        fulfilledQty: 0,
        unitPrice: 180,
        discountPercent: 0,
        taxRate: 18,
        isOptionalSkipped: true,
      },
    ]);
    expect(totals.subtotal).toBe(1000);
    expect(totals.discountTotal).toBe(80);
    expect(totals.taxTotal).toBe(24);
    expect(totals.grandTotal).toBe(944);
  });

  it('validates return eligibility against window and remaining sold quantity', () => {
    const seed = createSeedData();
    const ord = seed.orders.find((o) => o.id === 'ord-06')!; // completed 0 days ago, 3 units of itm-11
    // Seed already has 1 completed return for itm-11 on ord-06 -> 2 left
    const okCheck = checkReturnEligibility(ord, 'itm-11', 2, seed.returns, 14, ord.createdAt);
    expect(okCheck.eligible).toBe(true);
    expect(okCheck.maxReturnableQty).toBe(2);

    const overQty = checkReturnEligibility(ord, 'itm-11', 3, seed.returns, 14, ord.createdAt);
    expect(overQty.eligible).toBe(false);

    const lateDate = new Date(new Date(ord.createdAt).getTime() + 30 * 86400_000).toISOString();
    const expired = checkReturnEligibility(ord, 'itm-11', 1, seed.returns, 14, lateDate);
    expect(expired.eligible).toBe(false);
  });

  it('computes rule-based seasonal demand and respects manual override', () => {
    const res = computeProjectedDemand({
      prevYearDemand: 110,
      growthFactorPercent: 10,
      safetyBuffer: 15,
    });
    expect(res.formulaProjected).toBe(136);
    expect(res.finalProjected).toBe(136);

    const overridden = computeProjectedDemand({
      prevYearDemand: 65,
      growthFactorPercent: 12,
      safetyBuffer: 8,
      manualOverrideQty: 85,
    });
    expect(overridden.finalProjected).toBe(85);
    expect(overridden.deltaVsPrev).toBe(20);
  });
});
