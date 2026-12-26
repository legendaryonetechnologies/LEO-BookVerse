import {
  BooklistComponent,
  CatalogueItem,
  OrderLineItem,
  OrderRecord,
  PermissionAction,
  ReturnRecord,
  RoleDefinition,
  RoleId,
  SeasonalPlanEntry,
  StockRecord,
} from '../types/domain';
import { roundCurrency } from './format';

export const ROLES: RoleDefinition[] = [
  {
    id: 'owner',
    label: 'Bookshop Owner',
    description: 'Full access across catalogue, school orders, stock, purchasing, approvals, reports, and settings.',
    permissions: [
      'catalogue:read',
      'catalogue:write',
      'catalogue:archive',
      'booklists:read',
      'booklists:write',
      'booklists:approve',
      'stock:read',
      'stock:adjust',
      'stock:transfer',
      'stock:reserve',
      'purchasing:read',
      'purchasing:write',
      'purchasing:receive',
      'orders:read',
      'orders:create',
      'orders:fulfil',
      'orders:cancel',
      'returns:read',
      'returns:write',
      'returns:approve',
      'reports:read',
      'reports:export',
      'settings:manage',
    ],
  },
  {
    id: 'bookseller',
    label: 'Bookseller',
    description: 'Manages catalogue lookups, shelf stock, transfers, reservations, and customer inquiries.',
    permissions: [
      'catalogue:read',
      'catalogue:write',
      'booklists:read',
      'stock:read',
      'stock:transfer',
      'stock:reserve',
      'purchasing:read',
      'orders:read',
      'orders:create',
      'returns:read',
      'returns:write',
      'reports:read',
    ],
  },
  {
    id: 'school_coordinator',
    label: 'School Order Coordinator',
    description: 'Builds & manages versioned school booklists, grouped school orders, reservations, and seasonal plans.',
    permissions: [
      'catalogue:read',
      'booklists:read',
      'booklists:write',
      'booklists:approve',
      'stock:read',
      'stock:reserve',
      'purchasing:read',
      'orders:read',
      'orders:create',
      'orders:fulfil',
      'returns:read',
      'returns:write',
      'reports:read',
      'reports:export',
    ],
  },
  {
    id: 'purchaser',
    label: 'Purchaser',
    description: 'Handles publisher POs, backorders, partial receipts, supplier returns, and stock reconciliation.',
    permissions: [
      'catalogue:read',
      'catalogue:write',
      'booklists:read',
      'stock:read',
      'stock:adjust',
      'purchasing:read',
      'purchasing:write',
      'purchasing:receive',
      'orders:read',
      'returns:read',
      'reports:read',
      'reports:export',
    ],
  },
  {
    id: 'cashier',
    label: 'Cashier',
    description: 'Operates counter POS, receipts, pickup queue fulfilment, and initial return intake.',
    permissions: [
      'catalogue:read',
      'booklists:read',
      'stock:read',
      'orders:read',
      'orders:create',
      'orders:fulfil',
      'returns:read',
      'returns:write',
    ],
  },
];

export function hasPermission(roleId: RoleId, action: PermissionAction): boolean {
  const role = ROLES.find((r) => r.id === roleId);
  return role ? role.permissions.includes(action) : false;
}

export function getRoleLabel(roleId: RoleId): string {
  return ROLES.find((r) => r.id === roleId)?.label ?? roleId;
}

export function computeAvailableStock(stock: Pick<StockRecord, 'onHand' | 'reserved' | 'damaged'>): number {
  return Math.max(0, stock.onHand - stock.reserved - stock.damaged);
}

export function computeTotalAvailableForItem(
  stockRecords: StockRecord[],
  itemId: string,
  branchId?: string
): { onHand: number; reserved: number; damaged: number; available: number; dispatched: number; returned: number } {
  const filtered = stockRecords.filter(
    (s) => s.itemId === itemId && (!branchId || branchId === 'all' || s.branchId === branchId)
  );
  return filtered.reduce(
    (acc, s) => {
      const avail = computeAvailableStock(s);
      return {
        onHand: acc.onHand + s.onHand,
        reserved: acc.reserved + s.reserved,
        damaged: acc.damaged + s.damaged,
        available: acc.available + avail,
        dispatched: acc.dispatched + s.dispatched,
        returned: acc.returned + s.returned,
      };
    },
    { onHand: 0, reserved: 0, damaged: 0, available: 0, dispatched: 0, returned: 0 }
  );
}

export interface BundleComponentAvailability {
  component: BooklistComponent;
  item?: CatalogueItem;
  available: number;
  maxBundlesForComponent: number;
  shortfallForOne: number;
}

export interface BundleAvailabilitySummary {
  maxCompleteBundles: number;
  maxMandatoryBundles: number;
  components: BundleComponentAvailability[];
  totalCatalogValue: number;
  bottleneckTitles: string[];
}

export function computeBundleAvailability(
  components: BooklistComponent[],
  catalogue: CatalogueItem[],
  stockRecords: StockRecord[],
  branchId?: string
): BundleAvailabilitySummary {
  const itemMap = new Map(catalogue.map((c) => [c.id, c]));
  const compAvail: BundleComponentAvailability[] = components.map((comp) => {
    const totals = computeTotalAvailableForItem(stockRecords, comp.itemId, branchId);
    const maxForComp = comp.quantity > 0 ? Math.floor(totals.available / comp.quantity) : 0;
    return {
      component: comp,
      item: itemMap.get(comp.itemId),
      available: totals.available,
      maxBundlesForComponent: maxForComp,
      shortfallForOne: Math.max(0, comp.quantity - totals.available),
    };
  });

  const activeComps = compAvail.filter((c) => c.component.quantity > 0);
  const mandatoryComps = activeComps.filter((c) => c.component.mandatory);

  const maxCompleteBundles = activeComps.length
    ? Math.min(...activeComps.map((c) => c.maxBundlesForComponent))
    : 0;
  const maxMandatoryBundles = mandatoryComps.length
    ? Math.min(...mandatoryComps.map((c) => c.maxBundlesForComponent))
    : maxCompleteBundles;

  const bottleneckTitles = activeComps
    .filter((c) => c.maxBundlesForComponent === maxCompleteBundles)
    .map((c) => c.item?.title ?? c.component.itemId);

  const totalCatalogValue = roundCurrency(
    components.reduce((sum, c) => sum + c.unitPriceSnapshot * c.quantity, 0)
  );

  return {
    maxCompleteBundles,
    maxMandatoryBundles,
    components: compAvail,
    totalCatalogValue,
    bottleneckTitles,
  };
}

export interface OrderTotals {
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
}

export function computeLineTotals(line: Pick<OrderLineItem, 'quantity' | 'unitPrice' | 'discountPercent' | 'taxRate' | 'isOptionalSkipped'>): {
  gross: number;
  discount: number;
  taxable: number;
  tax: number;
  total: number;
} {
  if (line.isOptionalSkipped || line.quantity <= 0) {
    return { gross: 0, discount: 0, taxable: 0, tax: 0, total: 0 };
  }
  const gross = roundCurrency(line.quantity * line.unitPrice);
  const discount = roundCurrency(gross * (Math.min(100, Math.max(0, line.discountPercent)) / 100));
  const taxable = roundCurrency(gross - discount);
  const tax = roundCurrency(taxable * (Math.max(0, line.taxRate) / 100));
  const total = roundCurrency(taxable + tax);
  return { gross, discount, taxable, tax, total };
}

export function computeOrderTotals(lines: OrderLineItem[]): OrderTotals {
  return lines.reduce<OrderTotals>(
    (acc, line) => {
      const lt = computeLineTotals(line);
      return {
        subtotal: roundCurrency(acc.subtotal + lt.gross),
        discountTotal: roundCurrency(acc.discountTotal + lt.discount),
        taxTotal: roundCurrency(acc.taxTotal + lt.tax),
        grandTotal: roundCurrency(acc.grandTotal + lt.total),
      };
    },
    { subtotal: 0, discountTotal: 0, taxTotal: 0, grandTotal: 0 }
  );
}

export function checkReturnEligibility(
  order: OrderRecord | undefined,
  itemId: string,
  requestedQty: number,
  existingReturns: ReturnRecord[],
  returnWindowDays: number,
  referenceDateISO = new Date().toISOString()
): { eligible: boolean; maxReturnableQty: number; reason: string } {
  if (!order) {
    return { eligible: false, maxReturnableQty: 0, reason: 'Linked order not found.' };
  }
  if (!['dispatched', 'completed'].includes(order.status)) {
    return {
      eligible: false,
      maxReturnableQty: 0,
      reason: `Order status "${order.status}" is not yet dispatched or completed.`,
    };
  }
  const soldQty = order.lines
    .filter((l) => l.itemId === itemId && !l.isOptionalSkipped)
    .reduce((sum, l) => sum + (l.fulfilledQty > 0 ? l.fulfilledQty : l.quantity), 0);
  if (soldQty <= 0) {
    return { eligible: false, maxReturnableQty: 0, reason: 'This item is not part of the selected order.' };
  }
  const alreadyReturned = existingReturns
    .filter((r) => r.orderId === order.id && r.itemId === itemId && r.status !== 'rejected')
    .reduce((sum, r) => sum + r.quantity, 0);
  const maxReturnableQty = Math.max(0, soldQty - alreadyReturned);
  if (requestedQty > maxReturnableQty) {
    return {
      eligible: false,
      maxReturnableQty,
      reason: `Requested qty (${requestedQty}) exceeds remaining returnable qty (${maxReturnableQty}).`,
    };
  }
  const orderTime = new Date(order.updatedAt || order.createdAt).getTime();
  const refTime = new Date(referenceDateISO).getTime();
  const daysElapsed = Math.floor((refTime - orderTime) / (1000 * 60 * 60 * 24));
  if (daysElapsed > returnWindowDays) {
    return {
      eligible: false,
      maxReturnableQty,
      reason: `Return window exceeded (${daysElapsed} days elapsed; policy limit is ${returnWindowDays} days). Requires owner review.`,
    };
  }
  return {
    eligible: true,
    maxReturnableQty,
    reason: `Eligible within ${returnWindowDays}-day return window (${daysElapsed} days elapsed; ${maxReturnableQty} returnable).`,
  };
}

export function computeProjectedDemand(entry: Pick<SeasonalPlanEntry, 'prevYearDemand' | 'growthFactorPercent' | 'safetyBuffer' | 'manualOverrideQty'>): {
  formulaProjected: number;
  finalProjected: number;
  deltaVsPrev: number;
  formulaLabel: string;
} {
  const base = Math.max(0, entry.prevYearDemand);
  const growth = entry.growthFactorPercent;
  const buffer = Math.max(0, entry.safetyBuffer);
  const rawGrown = Math.round(base * (1 + growth / 100) * 1e6) / 1e6;
  const formulaProjected = Math.max(0, Math.ceil(rawGrown) + buffer);
  const finalProjected =
    entry.manualOverrideQty !== undefined && entry.manualOverrideQty !== null
      ? Math.max(0, entry.manualOverrideQty)
      : formulaProjected;
  return {
    formulaProjected,
    finalProjected,
    deltaVsPrev: finalProjected - base,
    formulaLabel: `ceil(${base} × (1 + ${growth}%)) + ${buffer}`,
  };
}
