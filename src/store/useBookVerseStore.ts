import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { z } from 'zod';
import {
  ActivityLog,
  AppSettings,
  BooklistComponent,
  BooklistStatus,
  BookVerseStateData,
  CatalogueItem,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  POStatus,
  PurchaseOrder,
  ReturnCondition,
  ReturnRecord,
  RoleId,
  SchoolBooklist,
  SeasonalPlanEntry,
  StockCondition,
  StockMovement,
  StockMovementType,
  StockRecord,
} from '../types/domain';
import { createSeedData } from '../data/seed';
import { generateId, nowISO, roundCurrency } from '../utils/format';
import {
  checkReturnEligibility,
  computeAvailableStock,
  computeOrderTotals,
  getRoleLabel,
} from '../utils/rules';

const backupSchema = z.object({
  schemaVersion: z.number(),
  branches: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()).min(1),
  publishers: z.array(z.object({ id: z.string(), name: z.string() }).passthrough()),
  schools: z.array(z.object({ id: z.string(), alias: z.string() }).passthrough()),
  catalogue: z.array(z.object({ id: z.string(), isbnOrSku: z.string(), title: z.string() }).passthrough()),
  booklists: z.array(z.object({ id: z.string(), refCode: z.string(), schoolId: z.string() }).passthrough()),
  stock: z.array(z.object({ id: z.string(), itemId: z.string(), branchId: z.string() }).passthrough()),
  reservations: z.array(z.object({ id: z.string(), itemId: z.string(), branchId: z.string() }).passthrough()),
  stockMovements: z.array(z.object({ id: z.string(), itemId: z.string() }).passthrough()),
  purchaseOrders: z.array(z.object({ id: z.string(), refCode: z.string(), publisherId: z.string() }).passthrough()),
  orders: z.array(z.object({ id: z.string(), refCode: z.string() }).passthrough()),
  returns: z.array(z.object({ id: z.string(), orderId: z.string(), itemId: z.string() }).passthrough()),
  seasonalPlans: z.array(z.object({ id: z.string(), itemId: z.string() }).passthrough()),
  activities: z.array(z.object({ id: z.string() }).passthrough()),
  settings: z.object({ businessProfile: z.object({ companyName: z.string() }).passthrough() }).passthrough(),
});

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface BookVerseActions {
  setActiveRole: (role: RoleId) => void;
  setTheme: (theme: 'light' | 'dark') => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  logActivity: (entry: Omit<ActivityLog, 'id' | 'timestamp' | 'actorRole'>) => void;

  // 01. Catalogue
  addCatalogueItem: (input: Omit<CatalogueItem, 'id' | 'refCode' | 'createdAt' | 'updatedAt'>, initialBranchId?: string, initialQty?: number) => ActionResult<CatalogueItem>;
  updateCatalogueItem: (id: string, patch: Partial<CatalogueItem>) => ActionResult;
  archiveCatalogueItem: (id: string) => ActionResult;
  restoreCatalogueItem: (id: string) => ActionResult;
  bulkImportCatalogue: (rows: Array<Omit<CatalogueItem, 'id' | 'refCode' | 'createdAt' | 'updatedAt'>>) => ActionResult<{ added: number; skipped: number }>;

  // 02. School Booklists
  addBooklist: (input: Omit<SchoolBooklist, 'id' | 'refCode' | 'version' | 'revisions' | 'createdAt' | 'updatedAt'>) => ActionResult<SchoolBooklist>;
  updateBooklist: (id: string, patch: Partial<SchoolBooklist>, createNewVersion?: boolean, revisionSummary?: string) => ActionResult;
  setBooklistStatus: (id: string, status: BooklistStatus) => ActionResult;
  reserveForBooklist: (booklistId: string, branchId: string, bundleQty: number, expiryDate: string) => ActionResult<{ reservedLines: number }>;

  // 03. Stock & Reservations
  adjustStock: (params: {
    itemId: string;
    branchId: string;
    bin?: string;
    quantityDelta: number;
    damagedDelta?: number;
    type: StockMovementType;
    note: string;
    condition?: StockCondition;
    referenceId?: string;
    referenceLabel?: string;
  }) => ActionResult;
  transferStock: (params: {
    itemId: string;
    fromBranchId: string;
    toBranchId: string;
    quantity: number;
    note: string;
  }) => ActionResult;
  createReservation: (params: {
    itemId: string;
    branchId: string;
    quantity: number;
    schoolOrCustomer: string;
    expiryDate: string;
    notes?: string;
  }) => ActionResult;
  releaseReservation: (reservationId: string) => ActionResult;

  // 04. Publisher & Purchasing
  addPublisher: (input: { name: string; contactPerson: string; phone: string; email: string; city: string; creditDays: number }) => ActionResult;
  createPurchaseOrder: (input: {
    publisherId: string;
    branchId: string;
    requestRef?: string;
    expectedDate: string;
    notes?: string;
    lines: Array<{ itemId: string; orderedQty: number; unitRate: number; taxRate: number }>;
  }) => ActionResult<PurchaseOrder>;
  receivePurchaseOrder: (params: {
    poId: string;
    receipts: Array<{ itemId: string; receiveQty: number }>;
    markBackorderRemaining?: boolean;
    note?: string;
  }) => ActionResult;
  returnToSupplier: (params: {
    poId: string;
    itemId: string;
    quantity: number;
    note: string;
  }) => ActionResult;
  recordSupplierPayment: (poId: string, amount: number) => ActionResult;

  // 05. Counter & School Orders
  createOrder: (input: {
    type: 'counter_pos' | 'school_order';
    branchId: string;
    schoolId?: string;
    customerName: string;
    customerPhone?: string;
    booklistId?: string;
    bundleQty?: number;
    fulfilmentMode: 'pickup' | 'delivery' | 'counter';
    lines: OrderLineItem[];
    status: OrderStatus;
    paymentAmount?: number;
    paymentMethod?: PaymentMethod;
    paymentRef?: string;
    dueDate?: string;
    notes?: string;
  }) => ActionResult<OrderRecord>;
  transitionOrderStatus: (orderId: string, nextStatus: OrderStatus) => ActionResult;
  recordOrderPayment: (orderId: string, amount: number, method: PaymentMethod, reference: string) => ActionResult;

  // 06. Returns & Seasonal Planning
  createReturn: (input: {
    orderId: string;
    itemId: string;
    quantity: number;
    reason: string;
    condition: ReturnCondition;
    exchangeItemId?: string;
    notes?: string;
  }) => ActionResult<ReturnRecord>;
  processReturnStatus: (returnId: string, nextStatus: 'approved' | 'rejected' | 'completed') => ActionResult;
  upsertSeasonalPlan: (entry: Omit<SeasonalPlanEntry, 'id' | 'updatedAt'> & { id?: string }) => ActionResult;

  // Data Management
  importBackupJSON: (jsonString: string) => ActionResult;
  resetDemoData: () => void;
}

export type BookVerseStore = BookVerseStateData & BookVerseActions;

function nextRef(prefix: string, existingRefs: string[]): string {
  const nums = existingRefs
    .map((r) => {
      const m = r.match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const maxNum = nums.length ? Math.max(...nums) : 0;
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export const useBookVerseStore = create<BookVerseStore>()(
  persist(
    (set, get) => ({
      ...createSeedData(),

      setActiveRole: (role) => {
        set({ activeRole: role });
        get().logActivity({
          module: 'settings',
          action: 'Switched Role (Demo)',
          summary: `Active demonstration role switched to ${getRoleLabel(role)}.`,
        });
      },

      setTheme: (theme) => {
        set((state) => ({
          settings: { ...state.settings, theme },
        }));
      },

      updateSettings: (partial) => {
        set((state) => ({
          settings: {
            ...state.settings,
            ...partial,
            businessProfile: partial.businessProfile
              ? { ...state.settings.businessProfile, ...partial.businessProfile }
              : state.settings.businessProfile,
            numbering: partial.numbering
              ? { ...state.settings.numbering, ...partial.numbering }
              : state.settings.numbering,
            rules: partial.rules
              ? { ...state.settings.rules, ...partial.rules }
              : state.settings.rules,
            dictionaries: partial.dictionaries
              ? { ...state.settings.dictionaries, ...partial.dictionaries }
              : state.settings.dictionaries,
          },
        }));
        get().logActivity({
          module: 'settings',
          action: 'Updated Settings',
          summary: 'Workspace configuration saved locally.',
        });
      },

      logActivity: (entry) => {
        set((state) => ({
          activities: [
            {
              id: generateId('act'),
              timestamp: nowISO(),
              actorRole: state.activeRole,
              ...entry,
            },
            ...state.activities,
          ].slice(0, 120),
        }));
      },

      // 01. Catalogue
      addCatalogueItem: (input, initialBranchId, initialQty = 0) => {
        const state = get();
        const dup = state.catalogue.find(
          (c) => c.isbnOrSku.toLowerCase() === input.isbnOrSku.trim().toLowerCase()
        );
        if (dup) {
          return { ok: false, error: `ISBN/SKU "${input.isbnOrSku}" already exists (${dup.refCode}).` };
        }
        const prefix =
          input.kind === 'book'
            ? state.settings.numbering.bookPrefix
            : state.settings.numbering.stationeryPrefix;
        const refCode = nextRef(
          prefix,
          state.catalogue.filter((c) => c.kind === input.kind).map((c) => c.refCode)
        );
        const now = nowISO();
        const item: CatalogueItem = {
          ...input,
          id: generateId('itm'),
          refCode,
          isbnOrSku: input.isbnOrSku.trim(),
          barcode: (input.barcode || input.isbnOrSku).replace(/\D/g, '') || input.isbnOrSku.trim(),
          createdAt: now,
          updatedAt: now,
        };
        const newStock: StockRecord[] = [];
        const newMovs: StockMovement[] = [];
        if (initialBranchId && initialQty >= 0) {
          newStock.push({
            id: generateId('stk'),
            itemId: item.id,
            branchId: initialBranchId,
            bin: state.settings.dictionaries.bins[0] || 'A1-01',
            onHand: initialQty,
            reserved: 0,
            damaged: 0,
            dispatched: 0,
            returned: 0,
            reorderPoint: item.reorderPoint,
            condition: 'good',
            updatedAt: now,
          });
          if (initialQty > 0) {
            newMovs.push({
              id: generateId('mv'),
              refCode: nextRef('MOV', state.stockMovements.map((m) => m.refCode)),
              itemId: item.id,
              branchId: initialBranchId,
              type: 'opening' as StockMovementType,
              quantityDelta: initialQty,
              referenceLabel: refCode,
              note: `Opening stock added with catalogue creation`,
              actorRole: state.activeRole,
              createdAt: now,
            });
          }
        }
        set((s) => ({
          catalogue: [item, ...s.catalogue],
          stock: [...newStock, ...s.stock],
          stockMovements: [...newMovs, ...s.stockMovements],
        }));
        get().logActivity({
          module: 'catalogue',
          action: 'Added Catalogue Item',
          entityId: item.id,
          entityRef: refCode,
          summary: `Added "${item.title}" (${item.isbnOrSku}) at ₹${item.price}.`,
        });
        return { ok: true, data: item };
      },

      updateCatalogueItem: (id, patch) => {
        const state = get();
        const existing = state.catalogue.find((c) => c.id === id);
        if (!existing) return { ok: false, error: 'Item not found.' };
        if (patch.isbnOrSku) {
          const dup = state.catalogue.find(
            (c) => c.id !== id && c.isbnOrSku.toLowerCase() === patch.isbnOrSku!.trim().toLowerCase()
          );
          if (dup) return { ok: false, error: `ISBN/SKU "${patch.isbnOrSku}" is already used by ${dup.refCode}.` };
        }
        set((s) => ({
          catalogue: s.catalogue.map((c) =>
            c.id === id ? { ...c, ...patch, updatedAt: nowISO() } : c
          ),
        }));
        get().logActivity({
          module: 'catalogue',
          action: 'Updated Catalogue Item',
          entityId: id,
          entityRef: existing.refCode,
          summary: `Updated details for "${patch.title || existing.title}".`,
        });
        return { ok: true };
      },

      archiveCatalogueItem: (id) => {
        const existing = get().catalogue.find((c) => c.id === id);
        if (!existing) return { ok: false, error: 'Item not found.' };
        set((s) => ({
          catalogue: s.catalogue.map((c) =>
            c.id === id ? { ...c, status: 'archived', updatedAt: nowISO() } : c
          ),
        }));
        get().logActivity({
          module: 'catalogue',
          action: 'Archived Item',
          entityId: id,
          entityRef: existing.refCode,
          summary: `Archived "${existing.title}" from active catalogue.`,
        });
        return { ok: true };
      },

      restoreCatalogueItem: (id) => {
        const existing = get().catalogue.find((c) => c.id === id);
        if (!existing) return { ok: false, error: 'Item not found.' };
        set((s) => ({
          catalogue: s.catalogue.map((c) =>
            c.id === id ? { ...c, status: 'active', updatedAt: nowISO() } : c
          ),
        }));
        get().logActivity({
          module: 'catalogue',
          action: 'Restored Item',
          entityId: id,
          entityRef: existing.refCode,
          summary: `Restored "${existing.title}" to active catalogue.`,
        });
        return { ok: true };
      },

      bulkImportCatalogue: (rows) => {
        let added = 0;
        let skipped = 0;
        for (const row of rows) {
          const res = get().addCatalogueItem(row, get().settings.defaultBranchId, 0);
          if (res.ok) added++;
          else skipped++;
        }
        return { ok: true, data: { added, skipped } };
      },

      // 02. School Booklists
      addBooklist: (input) => {
        const state = get();
        const refCode = nextRef(
          state.settings.numbering.booklistPrefix,
          state.booklists.map((b) => b.refCode)
        );
        const now = nowISO();
        const bl: SchoolBooklist = {
          ...input,
          id: generateId('bl'),
          refCode,
          version: 1,
          revisions: [
            {
              version: 1,
              savedAt: now,
              savedByRole: state.activeRole,
              summary: 'Initial booklist created',
              bundlePrice: input.bundlePrice,
              components: input.components.map((c) => ({ ...c })),
            },
          ],
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ booklists: [bl, ...s.booklists] }));
        get().logActivity({
          module: 'booklists',
          action: 'Created School Booklist',
          entityId: bl.id,
          entityRef: refCode,
          summary: `Created "${bl.title}" (v1) with ${bl.components.length} components.`,
        });
        return { ok: true, data: bl };
      },

      updateBooklist: (id, patch, createNewVersion = false, revisionSummary) => {
        const state = get();
        const existing = state.booklists.find((b) => b.id === id);
        if (!existing) return { ok: false, error: 'Booklist not found.' };
        const now = nowISO();
        const nextVersion = createNewVersion ? existing.version + 1 : existing.version;
        const nextComps: BooklistComponent[] = patch.components ?? existing.components;
        const nextPrice = patch.bundlePrice ?? existing.bundlePrice;
        const nextRevisions = createNewVersion
          ? [
              ...existing.revisions,
              {
                version: nextVersion,
                savedAt: now,
                savedByRole: state.activeRole,
                summary: revisionSummary || `Updated to version ${nextVersion}`,
                bundlePrice: nextPrice,
                components: nextComps.map((c) => ({ ...c })),
              },
            ]
          : existing.revisions;

        set((s) => ({
          booklists: s.booklists.map((b) =>
            b.id === id
              ? {
                  ...b,
                  ...patch,
                  version: nextVersion,
                  revisions: nextRevisions,
                  updatedAt: now,
                }
              : b
          ),
        }));
        get().logActivity({
          module: 'booklists',
          action: createNewVersion ? `Saved Booklist v${nextVersion}` : 'Updated Booklist',
          entityId: id,
          entityRef: existing.refCode,
          summary: revisionSummary || `Updated "${existing.title}".`,
        });
        return { ok: true };
      },

      setBooklistStatus: (id, status) => {
        const existing = get().booklists.find((b) => b.id === id);
        if (!existing) return { ok: false, error: 'Booklist not found.' };
        set((s) => ({
          booklists: s.booklists.map((b) =>
            b.id === id
              ? {
                  ...b,
                  status,
                  approvedBy: status === 'approved' ? getRoleLabel(s.activeRole) : b.approvedBy,
                  updatedAt: nowISO(),
                }
              : b
          ),
        }));
        get().logActivity({
          module: 'booklists',
          action: `Booklist ${status}`,
          entityId: id,
          entityRef: existing.refCode,
          summary: `Changed status of "${existing.title}" to ${status}.`,
        });
        return { ok: true };
      },

      reserveForBooklist: (booklistId, branchId, bundleQty, expiryDate) => {
        const state = get();
        const bl = state.booklists.find((b) => b.id === booklistId);
        if (!bl) return { ok: false, error: 'Booklist not found.' };
        if (bundleQty <= 0) return { ok: false, error: 'Bundle quantity must be positive.' };
        const school = state.schools.find((s) => s.id === bl.schoolId);
        let reservedLines = 0;
        for (const comp of bl.components) {
          const needed = comp.quantity * bundleQty;
          const stk = state.stock.find((s) => s.itemId === comp.itemId && s.branchId === branchId);
          const avail = stk ? computeAvailableStock(stk) : 0;
          const toReserve = bl.allowPartialFulfilment ? Math.min(avail, needed) : needed;
          if (!bl.allowPartialFulfilment && avail < needed) {
            const itm = state.catalogue.find((c) => c.id === comp.itemId);
            return {
              ok: false,
              error: `Insufficient available stock for "${itm?.title ?? comp.itemId}" (need ${needed}, available ${avail}). Enable partial fulfilment or transfer stock.`,
            };
          }
          if (toReserve > 0) {
            const res = get().createReservation({
              itemId: comp.itemId,
              branchId,
              quantity: toReserve,
              schoolOrCustomer: school?.alias ?? bl.title,
              expiryDate,
              notes: `Reserved from ${bl.refCode} (v${bl.version}) for ${bundleQty} bundle(s)`,
            });
            if (res.ok) reservedLines++;
          }
        }
        return { ok: true, data: { reservedLines } };
      },

      // 03. Stock & Reservations
      adjustStock: ({
        itemId,
        branchId,
        bin,
        quantityDelta,
        damagedDelta = 0,
        type,
        note,
        condition,
        referenceId,
        referenceLabel,
      }) => {
        const state = get();
        const now = nowISO();
        const existing = state.stock.find((s) => s.itemId === itemId && s.branchId === branchId);
        const item = state.catalogue.find((c) => c.id === itemId);
        if (!item) return { ok: false, error: 'Catalogue item not found.' };

        const curOnHand = existing?.onHand ?? 0;
        const curReserved = existing?.reserved ?? 0;
        const curDamaged = existing?.damaged ?? 0;
        const nextOnHand = curOnHand + quantityDelta;
        const nextDamaged = Math.max(0, curDamaged + damagedDelta);

        if (nextOnHand < 0) {
          return { ok: false, error: `Adjustment would result in negative stock (${nextOnHand}) for ${item.title}.` };
        }
        if (nextOnHand < curReserved) {
          return {
            ok: false,
            error: `Cannot reduce on-hand (${nextOnHand}) below reserved quantity (${curReserved}). Release reservations first.`,
          };
        }

        const movRef = nextRef('MOV', state.stockMovements.map((m) => m.refCode));
        set((s) => {
          const hasRec = s.stock.some((r) => r.itemId === itemId && r.branchId === branchId);
          const nextStock = hasRec
            ? s.stock.map((r) =>
                r.itemId === itemId && r.branchId === branchId
                  ? {
                      ...r,
                      onHand: nextOnHand,
                      damaged: nextDamaged,
                      bin: bin ?? r.bin,
                      condition: condition ?? r.condition,
                      updatedAt: now,
                    }
                  : r
              )
            : [
                {
                  id: generateId('stk'),
                  itemId,
                  branchId,
                  bin: bin || 'A1-01',
                  onHand: nextOnHand,
                  reserved: 0,
                  damaged: nextDamaged,
                  dispatched: 0,
                  returned: 0,
                  reorderPoint: item.reorderPoint,
                  condition: condition || 'good',
                  updatedAt: now,
                },
                ...s.stock,
              ];

          return {
            stock: nextStock,
            stockMovements: [
              {
                id: generateId('mv'),
                refCode: movRef,
                itemId,
                branchId,
                type,
                quantityDelta,
                referenceId,
                referenceLabel,
                note,
                actorRole: s.activeRole,
                createdAt: now,
              },
              ...s.stockMovements,
            ],
          };
        });
        get().logActivity({
          module: 'stock',
          action: type.replace(/_/g, ' '),
          entityId: itemId,
          entityRef: movRef,
          summary: `${item.title}: on-hand ${quantityDelta >= 0 ? '+' : ''}${quantityDelta}${damagedDelta ? `, damaged ${damagedDelta >= 0 ? '+' : ''}${damagedDelta}` : ''} (${note}).`,
        });
        return { ok: true };
      },

      transferStock: ({ itemId, fromBranchId, toBranchId, quantity, note }) => {
        if (fromBranchId === toBranchId) return { ok: false, error: 'Source and destination branch must differ.' };
        if (quantity <= 0) return { ok: false, error: 'Transfer quantity must be greater than zero.' };
        const state = get();
        const source = state.stock.find((s) => s.itemId === itemId && s.branchId === fromBranchId);
        const avail = source ? computeAvailableStock(source) : 0;
        if (avail < quantity) {
          return { ok: false, error: `Only ${avail} available units at source branch (cannot transfer ${quantity}).` };
        }
        const trfRef = `TRF-${String(Math.floor(Math.random() * 9000 + 1000))}`;
        const outRes = get().adjustStock({
          itemId,
          branchId: fromBranchId,
          quantityDelta: -quantity,
          type: 'transfer_out',
          referenceLabel: trfRef,
          note: note || `Transfer to ${toBranchId}`,
        });
        if (!outRes.ok) return outRes;
        get().adjustStock({
          itemId,
          branchId: toBranchId,
          quantityDelta: quantity,
          type: 'transfer_in',
          referenceLabel: trfRef,
          note: note || `Transfer from ${fromBranchId}`,
        });
        return { ok: true };
      },

      createReservation: ({ itemId, branchId, quantity, schoolOrCustomer, expiryDate, notes }) => {
        if (quantity <= 0) return { ok: false, error: 'Reservation quantity must be positive.' };
        const state = get();
        const stk = state.stock.find((s) => s.itemId === itemId && s.branchId === branchId);
        const avail = stk ? computeAvailableStock(stk) : 0;
        if (avail < quantity) {
          return { ok: false, error: `Only ${avail} available units in selected branch; cannot reserve ${quantity}.` };
        }
        const refCode = nextRef(
          state.settings.numbering.reservationPrefix,
          state.reservations.map((r) => r.refCode)
        );
        const movRef = nextRef('MOV', state.stockMovements.map((m) => m.refCode));
        const now = nowISO();
        const resId = generateId('res');
        set((s) => ({
          stock: s.stock.map((r) =>
            r.itemId === itemId && r.branchId === branchId
              ? { ...r, reserved: r.reserved + quantity, updatedAt: now }
              : r
          ),
          reservations: [
            {
              id: resId,
              refCode,
              itemId,
              branchId,
              quantity,
              schoolOrCustomer,
              expiryDate,
              status: 'active',
              notes,
              createdAt: now,
              updatedAt: now,
            },
            ...s.reservations,
          ],
          stockMovements: [
            {
              id: generateId('mv'),
              refCode: movRef,
              itemId,
              branchId,
              type: 'reservation_hold',
              quantityDelta: 0,
              reservedDelta: quantity,
              referenceId: resId,
              referenceLabel: refCode,
              note: `Reserved for ${schoolOrCustomer}`,
              actorRole: s.activeRole,
              createdAt: now,
            },
            ...s.stockMovements,
          ],
        }));
        get().logActivity({
          module: 'stock',
          action: 'Reserved Stock',
          entityId: resId,
          entityRef: refCode,
          summary: `Held ${quantity} units for ${schoolOrCustomer} until ${expiryDate}.`,
        });
        return { ok: true };
      },

      releaseReservation: (reservationId) => {
        const state = get();
        const res = state.reservations.find((r) => r.id === reservationId);
        if (!res) return { ok: false, error: 'Reservation not found.' };
        if (res.status !== 'active') return { ok: false, error: 'Only active reservations can be released.' };
        const now = nowISO();
        const movRef = nextRef('MOV', state.stockMovements.map((m) => m.refCode));
        set((s) => ({
          reservations: s.reservations.map((r) =>
            r.id === reservationId ? { ...r, status: 'released', updatedAt: now } : r
          ),
          stock: s.stock.map((st) =>
            st.itemId === res.itemId && st.branchId === res.branchId
              ? { ...st, reserved: Math.max(0, st.reserved - res.quantity), updatedAt: now }
              : st
          ),
          stockMovements: [
            {
              id: generateId('mv'),
              refCode: movRef,
              itemId: res.itemId,
              branchId: res.branchId,
              type: 'reservation_release',
              quantityDelta: 0,
              reservedDelta: -res.quantity,
              referenceId: res.id,
              referenceLabel: res.refCode,
              note: `Released reservation for ${res.schoolOrCustomer}`,
              actorRole: s.activeRole,
              createdAt: now,
            },
            ...s.stockMovements,
          ],
        }));
        get().logActivity({
          module: 'stock',
          action: 'Released Reservation',
          entityId: res.id,
          entityRef: res.refCode,
          summary: `Released ${res.quantity} reserved units back to available stock.`,
        });
        return { ok: true };
      },

      // 04. Publisher & Purchasing
      addPublisher: (input) => {
        const state = get();
        const code = nextRef('PUB', state.publishers.map((p) => p.code));
        set((s) => ({
          publishers: [
            { id: generateId('pub'), code, ...input, status: 'active', outstandingDue: 0 },
            ...s.publishers,
          ],
        }));
        return { ok: true };
      },

      createPurchaseOrder: (input) => {
        const state = get();
        if (!input.lines.length) return { ok: false, error: 'Add at least one line item.' };
        const refCode = nextRef(
          state.settings.numbering.poPrefix,
          state.purchaseOrders.map((p) => p.refCode)
        );
        const subtotal = roundCurrency(
          input.lines.reduce((sum, l) => sum + l.orderedQty * l.unitRate, 0)
        );
        const taxAmount = roundCurrency(
          input.lines.reduce((sum, l) => sum + l.orderedQty * l.unitRate * (l.taxRate / 100), 0)
        );
        const totalAmount = roundCurrency(subtotal + taxAmount);
        const now = nowISO();
        const po: PurchaseOrder = {
          id: generateId('po'),
          refCode,
          publisherId: input.publisherId,
          branchId: input.branchId,
          requestRef: input.requestRef,
          expectedDate: input.expectedDate,
          status: 'ordered',
          lines: input.lines.map((l) => ({
            ...l,
            receivedQty: 0,
            returnedToSupplierQty: 0,
          })),
          subtotal,
          taxAmount,
          totalAmount,
          paidAmount: 0,
          notes: input.notes,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({
          purchaseOrders: [po, ...s.purchaseOrders],
          publishers: s.publishers.map((p) =>
            p.id === input.publisherId
              ? { ...p, outstandingDue: roundCurrency(p.outstandingDue + totalAmount) }
              : p
          ),
        }));
        get().logActivity({
          module: 'purchasing',
          action: 'Created Purchase Order',
          entityId: po.id,
          entityRef: refCode,
          summary: `Raised ${refCode} totaling ₹${totalAmount.toLocaleString('en-IN')}.`,
        });
        return { ok: true, data: po };
      },

      receivePurchaseOrder: ({ poId, receipts, markBackorderRemaining = false, note }) => {
        const state = get();
        const po = state.purchaseOrders.find((p) => p.id === poId);
        if (!po) return { ok: false, error: 'Purchase order not found.' };
        let totalReceivedNow = 0;

        const updatedLines = po.lines.map((line) => {
          const rec = receipts.find((r) => r.itemId === line.itemId);
          const qty = rec ? Math.max(0, rec.receiveQty) : 0;
          const remaining = Math.max(0, line.orderedQty - line.receivedQty);
          const actualReceive = Math.min(qty, remaining);
          if (actualReceive > 0) {
            totalReceivedNow += actualReceive;
            get().adjustStock({
              itemId: line.itemId,
              branchId: po.branchId,
              quantityDelta: actualReceive,
              type: 'purchase_receipt',
              referenceId: po.id,
              referenceLabel: po.refCode,
              note: note || `Received against ${po.refCode}`,
            });
          }
          return { ...line, receivedQty: line.receivedQty + actualReceive };
        });

        if (totalReceivedNow === 0 && !markBackorderRemaining) {
          return { ok: false, error: 'Enter at least 1 unit to receive.' };
        }
        const allReceived = updatedLines.every((l) => l.receivedQty >= l.orderedQty);
        const nextStatus: POStatus = allReceived
          ? 'received'
          : markBackorderRemaining
          ? 'backordered'
          : 'partially_received';

        set((s) => ({
          purchaseOrders: s.purchaseOrders.map((p) =>
            p.id === poId ? { ...p, lines: updatedLines, status: nextStatus, updatedAt: nowISO() } : p
          ),
        }));
        get().logActivity({
          module: 'purchasing',
          action: 'Received PO Units',
          entityId: po.id,
          entityRef: po.refCode,
          summary: `Received ${totalReceivedNow} units on ${po.refCode}; status now ${nextStatus.replace('_', ' ')}.`,
        });
        return { ok: true };
      },

      returnToSupplier: ({ poId, itemId, quantity, note }) => {
        const state = get();
        const po = state.purchaseOrders.find((p) => p.id === poId);
        if (!po) return { ok: false, error: 'Purchase order not found.' };
        const line = po.lines.find((l) => l.itemId === itemId);
        if (!line) return { ok: false, error: 'Line item not found on PO.' };
        const maxReturn = line.receivedQty - line.returnedToSupplierQty;
        if (quantity <= 0 || quantity > maxReturn) {
          return { ok: false, error: `Return quantity must be between 1 and ${maxReturn}.` };
        }
        const stkRes = get().adjustStock({
          itemId,
          branchId: po.branchId,
          quantityDelta: -quantity,
          type: 'supplier_return',
          referenceId: po.id,
          referenceLabel: po.refCode,
          note: note || `Supplier return against ${po.refCode}`,
        });
        if (!stkRes.ok) return stkRes;
        const creditValue = roundCurrency(quantity * line.unitRate * (1 + line.taxRate / 100));
        set((s) => ({
          purchaseOrders: s.purchaseOrders.map((p) =>
            p.id === poId
              ? {
                  ...p,
                  lines: p.lines.map((l) =>
                    l.itemId === itemId
                      ? { ...l, returnedToSupplierQty: l.returnedToSupplierQty + quantity }
                      : l
                  ),
                  updatedAt: nowISO(),
                }
              : p
          ),
          publishers: s.publishers.map((pub) =>
            pub.id === po.publisherId
              ? { ...pub, outstandingDue: Math.max(0, roundCurrency(pub.outstandingDue - creditValue)) }
              : pub
          ),
        }));
        return { ok: true };
      },

      recordSupplierPayment: (poId, amount) => {
        const state = get();
        const po = state.purchaseOrders.find((p) => p.id === poId);
        if (!po) return { ok: false, error: 'PO not found.' };
        const due = roundCurrency(po.totalAmount - po.paidAmount);
        if (amount <= 0 || amount > due + 0.01) {
          return { ok: false, error: `Enter an amount between ₹1 and ₹${due}.` };
        }
        set((s) => ({
          purchaseOrders: s.purchaseOrders.map((p) =>
            p.id === poId
              ? { ...p, paidAmount: roundCurrency(p.paidAmount + amount), updatedAt: nowISO() }
              : p
          ),
          publishers: s.publishers.map((pub) =>
            pub.id === po.publisherId
              ? { ...pub, outstandingDue: Math.max(0, roundCurrency(pub.outstandingDue - amount)) }
              : pub
          ),
        }));
        get().logActivity({
          module: 'purchasing',
          action: 'Recorded Supplier Payment (Demo)',
          entityId: po.id,
          entityRef: po.refCode,
          summary: `Recorded local demo payment of ₹${amount.toLocaleString('en-IN')} for ${po.refCode}.`,
        });
        return { ok: true };
      },

      // 05. Counter & School Orders
      createOrder: (input) => {
        const state = get();
        const activeLines = input.lines.filter((l) => !l.isOptionalSkipped && l.quantity > 0);
        if (!activeLines.length) {
          return { ok: false, error: 'Add at least one active item to the order.' };
        }
        // Stock availability check for immediate completion or reservation
        if (['confirmed', 'picking', 'ready_pickup', 'dispatched', 'completed'].includes(input.status)) {
          for (const line of activeLines) {
            const stk = state.stock.find((s) => s.itemId === line.itemId && s.branchId === input.branchId);
            const avail = stk ? computeAvailableStock(stk) : 0;
            if (avail < line.quantity) {
              const itm = state.catalogue.find((c) => c.id === line.itemId);
              return {
                ok: false,
                error: `Insufficient available stock for "${itm?.title ?? line.itemId}" (requested ${line.quantity}, available ${avail}). Save as Draft or adjust quantity.`,
              };
            }
          }
        }

        const refCode = nextRef(
          state.settings.numbering.orderPrefix,
          state.orders.map((o) => o.refCode)
        );
        const invoiceCode = nextRef(
          state.settings.numbering.invoicePrefix,
          state.orders.map((o) => o.invoiceCode || '').filter(Boolean)
        );
        const totals = computeOrderTotals(input.lines);
        const paidTotal = roundCurrency(Math.min(totals.grandTotal, Math.max(0, input.paymentAmount ?? 0)));
        const dueAmount = roundCurrency(Math.max(0, totals.grandTotal - paidTotal));
        const now = nowISO();
        const orderId = generateId('ord');

        const isCompleted = ['dispatched', 'completed'].includes(input.status);
        const isReserving = ['confirmed', 'picking', 'ready_pickup'].includes(input.status);

        const preparedLines: OrderLineItem[] = input.lines.map((l) => {
          if (l.isOptionalSkipped) return { ...l, reservedQty: 0, fulfilledQty: 0 };
          return {
            ...l,
            reservedQty: isReserving ? l.quantity : 0,
            fulfilledQty: isCompleted ? l.quantity : 0,
          };
        });

        const order: OrderRecord = {
          id: orderId,
          refCode,
          invoiceCode,
          type: input.type,
          branchId: input.branchId,
          schoolId: input.schoolId,
          customerName: input.customerName.trim() || 'Walk-in Customer',
          customerPhone: input.customerPhone,
          booklistId: input.booklistId,
          bundleQty: input.bundleQty,
          fulfilmentMode: input.fulfilmentMode,
          status: input.status,
          lines: preparedLines,
          subtotal: totals.subtotal,
          discountTotal: totals.discountTotal,
          taxTotal: totals.taxTotal,
          grandTotal: totals.grandTotal,
          payments:
            paidTotal > 0
              ? [
                  {
                    id: generateId('pay'),
                    amount: paidTotal,
                    method: input.paymentMethod || 'cash',
                    reference: input.paymentRef || `DEMO-${refCode}`,
                    recordedAt: now,
                    simulatedNote: 'Simulated local demonstration payment entry',
                  },
                ]
              : [],
          paidTotal,
          dueAmount,
          dueDate: input.dueDate,
          notes: input.notes,
          createdAt: now,
          updatedAt: now,
        };

        set((s) => {
          const nextStock = [...s.stock];
          const nextMovs = [...s.stockMovements];
          let movCounter = nextMovs.length + 1000;

          for (const line of preparedLines) {
            if (line.isOptionalSkipped || line.quantity <= 0) continue;
            const idx = nextStock.findIndex(
              (r) => r.itemId === line.itemId && r.branchId === input.branchId
            );
            if (idx === -1) continue;
            if (isReserving) {
              nextStock[idx] = {
                ...nextStock[idx],
                reserved: nextStock[idx].reserved + line.quantity,
                updatedAt: now,
              };
              nextMovs.unshift({
                id: generateId('mv'),
                refCode: `MOV-${++movCounter}`,
                itemId: line.itemId,
                branchId: input.branchId,
                type: 'reservation_hold',
                quantityDelta: 0,
                reservedDelta: line.quantity,
                referenceId: orderId,
                referenceLabel: refCode,
                note: `Order reservation (${order.customerName})`,
                actorRole: s.activeRole,
                createdAt: now,
              });
            } else if (isCompleted) {
              nextStock[idx] = {
                ...nextStock[idx],
                onHand: Math.max(0, nextStock[idx].onHand - line.quantity),
                dispatched: nextStock[idx].dispatched + line.quantity,
                updatedAt: now,
              };
              nextMovs.unshift({
                id: generateId('mv'),
                refCode: `MOV-${++movCounter}`,
                itemId: line.itemId,
                branchId: input.branchId,
                type: 'sale_dispatch',
                quantityDelta: -line.quantity,
                referenceId: orderId,
                referenceLabel: refCode,
                note: `Fulfilled ${input.type === 'counter_pos' ? 'POS sale' : 'school order'} (${order.customerName})`,
                actorRole: s.activeRole,
                createdAt: now,
              });
            }
          }

          return {
            orders: [order, ...s.orders],
            stock: nextStock,
            stockMovements: nextMovs,
          };
        });

        get().logActivity({
          module: 'orders',
          action: input.type === 'counter_pos' ? 'Completed Counter POS Sale' : 'Created School Order',
          entityId: orderId,
          entityRef: refCode,
          summary: `${order.customerName} — ₹${totals.grandTotal.toLocaleString('en-IN')} (${input.status.replace('_', ' ')}).`,
        });
        return { ok: true, data: order };
      },

      transitionOrderStatus: (orderId, nextStatus) => {
        const state = get();
        const order = state.orders.find((o) => o.id === orderId);
        if (!order) return { ok: false, error: 'Order not found.' };
        if (order.status === nextStatus) return { ok: true };

        const now = nowISO();
        const prev = order.status;

        // Dispatched/Completed from reserved state: deduct onHand & release reserved atomically (NO DOUBLE DEDUCTION)
        if (['dispatched', 'completed'].includes(nextStatus) && !['dispatched', 'completed'].includes(prev)) {
          set((s) => {
            const nextStock = [...s.stock];
            const nextMovs = [...s.stockMovements];
            let movCounter = nextMovs.length + 1000;

            const updatedLines = order.lines.map((line) => {
              if (line.isOptionalSkipped || line.fulfilledQty >= line.quantity) return line;
              const toFulfil = line.quantity - line.fulfilledQty;
              const releaseFromReserved = Math.min(line.reservedQty, toFulfil);
              const idx = nextStock.findIndex(
                (r) => r.itemId === line.itemId && r.branchId === order.branchId
              );
              if (idx !== -1) {
                nextStock[idx] = {
                  ...nextStock[idx],
                  onHand: Math.max(0, nextStock[idx].onHand - toFulfil),
                  reserved: Math.max(0, nextStock[idx].reserved - releaseFromReserved),
                  dispatched: nextStock[idx].dispatched + toFulfil,
                  updatedAt: now,
                };
                nextMovs.unshift({
                  id: generateId('mv'),
                  refCode: `MOV-${++movCounter}`,
                  itemId: line.itemId,
                  branchId: order.branchId,
                  type: 'sale_dispatch',
                  quantityDelta: -toFulfil,
                  reservedDelta: -releaseFromReserved,
                  referenceId: order.id,
                  referenceLabel: order.refCode,
                  note: `Dispatched ${order.refCode} (released ${releaseFromReserved} reserved)`,
                  actorRole: s.activeRole,
                  createdAt: now,
                });
              }
              return { ...line, reservedQty: 0, fulfilledQty: line.quantity };
            });

            return {
              orders: s.orders.map((o) =>
                o.id === orderId ? { ...o, status: nextStatus, lines: updatedLines, updatedAt: now } : o
              ),
              stock: nextStock,
              stockMovements: nextMovs,
            };
          });
        } else if (nextStatus === 'cancelled') {
          // Release any held reservations
          set((s) => {
            const nextStock = [...s.stock];
            const nextMovs = [...s.stockMovements];
            let movCounter = nextMovs.length + 1000;
            const updatedLines = order.lines.map((line) => {
              if (line.reservedQty > 0) {
                const idx = nextStock.findIndex(
                  (r) => r.itemId === line.itemId && r.branchId === order.branchId
                );
                if (idx !== -1) {
                  nextStock[idx] = {
                    ...nextStock[idx],
                    reserved: Math.max(0, nextStock[idx].reserved - line.reservedQty),
                    updatedAt: now,
                  };
                  nextMovs.unshift({
                    id: generateId('mv'),
                    refCode: `MOV-${++movCounter}`,
                    itemId: line.itemId,
                    branchId: order.branchId,
                    type: 'reservation_release',
                    quantityDelta: 0,
                    reservedDelta: -line.reservedQty,
                    referenceId: order.id,
                    referenceLabel: order.refCode,
                    note: `Released reservation on order cancellation`,
                    actorRole: s.activeRole,
                    createdAt: now,
                  });
                }
              }
              return { ...line, reservedQty: 0 };
            });
            return {
              orders: s.orders.map((o) =>
                o.id === orderId ? { ...o, status: 'cancelled', lines: updatedLines, updatedAt: now } : o
              ),
              stock: nextStock,
              stockMovements: nextMovs,
            };
          });
        } else if (nextStatus === 'reversed' && ['dispatched', 'completed'].includes(prev)) {
          // Restore dispatched stock safely
          set((s) => {
            const nextStock = [...s.stock];
            const nextMovs = [...s.stockMovements];
            let movCounter = nextMovs.length + 1000;
            const updatedLines = order.lines.map((line) => {
              if (line.fulfilledQty > 0) {
                const idx = nextStock.findIndex(
                  (r) => r.itemId === line.itemId && r.branchId === order.branchId
                );
                if (idx !== -1) {
                  nextStock[idx] = {
                    ...nextStock[idx],
                    onHand: nextStock[idx].onHand + line.fulfilledQty,
                    dispatched: Math.max(0, nextStock[idx].dispatched - line.fulfilledQty),
                    updatedAt: now,
                  };
                  nextMovs.unshift({
                    id: generateId('mv'),
                    refCode: `MOV-${++movCounter}`,
                    itemId: line.itemId,
                    branchId: order.branchId,
                    type: 'order_reversal',
                    quantityDelta: line.fulfilledQty,
                    referenceId: order.id,
                    referenceLabel: order.refCode,
                    note: `Reversed completed order ${order.refCode}`,
                    actorRole: s.activeRole,
                    createdAt: now,
                  });
                }
              }
              return { ...line, fulfilledQty: 0 };
            });
            return {
              orders: s.orders.map((o) =>
                o.id === orderId
                  ? { ...o, status: 'reversed', lines: updatedLines, dueAmount: 0, updatedAt: now }
                  : o
              ),
              stock: nextStock,
              stockMovements: nextMovs,
            };
          });
        } else {
          set((s) => ({
            orders: s.orders.map((o) =>
              o.id === orderId ? { ...o, status: nextStatus, updatedAt: now } : o
            ),
          }));
        }

        get().logActivity({
          module: 'orders',
          action: `Order → ${nextStatus.replace('_', ' ')}`,
          entityId: order.id,
          entityRef: order.refCode,
          summary: `Moved ${order.refCode} from ${prev.replace('_', ' ')} to ${nextStatus.replace('_', ' ')}.`,
        });
        return { ok: true };
      },

      recordOrderPayment: (orderId, amount, method, reference) => {
        const state = get();
        const order = state.orders.find((o) => o.id === orderId);
        if (!order) return { ok: false, error: 'Order not found.' };
        if (amount <= 0 || amount > order.dueAmount + 0.05) {
          return { ok: false, error: `Payment must be between ₹1 and ₹${order.dueAmount}.` };
        }
        const now = nowISO();
        const nextPaid = roundCurrency(order.paidTotal + amount);
        const nextDue = roundCurrency(Math.max(0, order.grandTotal - nextPaid));
        set((s) => ({
          orders: s.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  paidTotal: nextPaid,
                  dueAmount: nextDue,
                  payments: [
                    ...o.payments,
                    {
                      id: generateId('pay'),
                      amount,
                      method,
                      reference: reference || `DEMO-${now.slice(-6)}`,
                      recordedAt: now,
                      simulatedNote: 'Local demonstration payment entry',
                    },
                  ],
                  updatedAt: now,
                }
              : o
          ),
        }));
        get().logActivity({
          module: 'orders',
          action: 'Recorded Payment (Demo)',
          entityId: order.id,
          entityRef: order.refCode,
          summary: `Recorded ₹${amount.toLocaleString('en-IN')} (${method}) on ${order.refCode}.`,
        });
        return { ok: true };
      },

      // 06. Returns & Seasonal Planning
      createReturn: (input) => {
        const state = get();
        const order = state.orders.find((o) => o.id === input.orderId);
        const check = checkReturnEligibility(
          order,
          input.itemId,
          input.quantity,
          state.returns,
          state.settings.rules.returnWindowDays
        );
        const line = order?.lines.find((l) => l.itemId === input.itemId);
        const unitNet = line
          ? line.unitPrice * (1 - line.discountPercent / 100) * (1 + line.taxRate / 100)
          : 0;
        const refundAmount = roundCurrency(unitNet * input.quantity);
        const refCode = nextRef(
          state.settings.numbering.returnPrefix,
          state.returns.map((r) => r.refCode)
        );
        const now = nowISO();
        const ret: ReturnRecord = {
          id: generateId('ret'),
          refCode,
          orderId: input.orderId,
          itemId: input.itemId,
          branchId: order?.branchId || state.settings.defaultBranchId,
          quantity: input.quantity,
          reason: input.reason,
          condition: input.condition,
          exchangeItemId: input.exchangeItemId,
          refundAmount,
          status: 'pending',
          eligibilityPassed: check.eligible,
          eligibilityNote: check.reason,
          notes: input.notes,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ returns: [ret, ...s.returns] }));
        get().logActivity({
          module: 'returns',
          action: 'Logged Return Request',
          entityId: ret.id,
          entityRef: refCode,
          summary: `Return of ${input.quantity} unit(s) against ${order?.refCode ?? input.orderId} (${check.eligible ? 'Eligible' : 'Needs Review'}).`,
        });
        return { ok: true, data: ret };
      },

      processReturnStatus: (returnId, nextStatus) => {
        const state = get();
        const ret = state.returns.find((r) => r.id === returnId);
        if (!ret) return { ok: false, error: 'Return record not found.' };
        if (ret.status === 'completed' || ret.status === 'rejected') {
          return { ok: false, error: `Return is already ${ret.status}.` };
        }
        if (nextStatus === 'completed') {
          const isResellable = ret.condition === 'resellable' || ret.condition === 'wrong_edition';
          get().adjustStock({
            itemId: ret.itemId,
            branchId: ret.branchId,
            quantityDelta: ret.quantity,
            damagedDelta: isResellable ? 0 : ret.quantity,
            type: 'customer_return',
            referenceId: ret.id,
            referenceLabel: ret.refCode,
            note: `Processed return (${ret.condition}) from ${ret.refCode}`,
          });
          set((s) => ({
            stock: s.stock.map((st) =>
              st.itemId === ret.itemId && st.branchId === ret.branchId
                ? { ...st, returned: st.returned + ret.quantity }
                : st
            ),
          }));
        }
        set((s) => ({
          returns: s.returns.map((r) =>
            r.id === returnId ? { ...r, status: nextStatus, updatedAt: nowISO() } : r
          ),
        }));
        get().logActivity({
          module: 'returns',
          action: `Return ${nextStatus}`,
          entityId: ret.id,
          entityRef: ret.refCode,
          summary: `Marked ${ret.refCode} as ${nextStatus}.`,
        });
        return { ok: true };
      },

      upsertSeasonalPlan: (entry) => {
        const now = nowISO();
        if (entry.id) {
          set((s) => ({
            seasonalPlans: s.seasonalPlans.map((p) =>
              p.id === entry.id ? { ...p, ...entry, updatedAt: now } : p
            ),
          }));
        } else {
          set((s) => ({
            seasonalPlans: [
              { ...entry, id: generateId('sp'), updatedAt: now },
              ...s.seasonalPlans,
            ],
          }));
        }
        return { ok: true };
      },

      importBackupJSON: (jsonString) => {
        try {
          const parsed = JSON.parse(jsonString);
          const result = backupSchema.safeParse(parsed);
          if (!result.success) {
            return {
              ok: false,
              error: `Invalid backup schema: ${result.error.issues[0]?.path.join('.')} ${result.error.issues[0]?.message}`,
            };
          }
          set(parsed as BookVerseStateData);
          get().logActivity({
            module: 'system',
            action: 'Restored JSON Backup',
            summary: 'Validated and restored local demonstration dataset from backup file.',
          });
          return { ok: true };
        } catch (err) {
          return { ok: false, error: `Failed to parse JSON: ${err instanceof Error ? err.message : 'Unknown error'}` };
        }
      },

      resetDemoData: () => {
        set(createSeedData());
      },
    }),
    {
      name: 'leo-bookverse-store-v1',
    }
  )
);
