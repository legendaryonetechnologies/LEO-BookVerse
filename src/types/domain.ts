export type RoleId =
  | 'owner'
  | 'bookseller'
  | 'school_coordinator'
  | 'purchaser'
  | 'cashier';

export type PermissionAction =
  | 'catalogue:read'
  | 'catalogue:write'
  | 'catalogue:archive'
  | 'booklists:read'
  | 'booklists:write'
  | 'booklists:approve'
  | 'stock:read'
  | 'stock:adjust'
  | 'stock:transfer'
  | 'stock:reserve'
  | 'purchasing:read'
  | 'purchasing:write'
  | 'purchasing:receive'
  | 'orders:read'
  | 'orders:create'
  | 'orders:fulfil'
  | 'orders:cancel'
  | 'returns:read'
  | 'returns:write'
  | 'returns:approve'
  | 'reports:read'
  | 'reports:export'
  | 'settings:manage';

export interface RoleDefinition {
  id: RoleId;
  label: string;
  description: string;
  permissions: PermissionAction[];
}

export interface Branch {
  id: string;
  code: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  isDefault: boolean;
}

export interface Publisher {
  id: string;
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  creditDays: number;
  status: 'active' | 'inactive';
  outstandingDue: number;
}

export interface SchoolAccount {
  id: string;
  code: string;
  alias: string;
  area: string;
  coordinatorName: string;
  phone: string;
  email: string;
  board: 'CBSE' | 'State Board' | 'ICSE' | 'IB';
  creditLimit: number;
  notes?: string;
}

// 01. Book & Stationery Catalogue
export type ItemKind = 'book' | 'stationery';
export type ItemStatus = 'active' | 'discontinued' | 'archived';

export interface CatalogueItem {
  id: string;
  refCode: string; // e.g., BK-1001 or ST-2001
  kind: ItemKind;
  isbnOrSku: string;
  barcode: string;
  title: string;
  author: string;
  publisherId: string;
  edition: string;
  language: string;
  subject: string;
  grade: string;
  stationeryVariant?: string;
  format: string; // Paperback, Hardcover, Spiral Workbook, Box Set, Pack of 10, etc.
  coverColor: string; // Accent fallback color for cover-led UI
  coverPreview?: string; // Local uploaded data URL or blank
  price: number; // Selling MRP / unit price in INR
  costPrice: number; // Typical procurement rate
  taxRate: number; // GST % (0 for books, 12 or 18 for stationery)
  reorderPoint: number;
  status: ItemStatus;
  createdAt: string;
  updatedAt: string;
}

// 02. School Booklists & Bundles
export type BooklistStatus = 'draft' | 'review' | 'approved' | 'rejected' | 'archived';

export interface BooklistComponent {
  itemId: string;
  quantity: number;
  mandatory: boolean;
  unitPriceSnapshot: number;
  note?: string;
}

export interface BooklistRevision {
  version: number;
  savedAt: string;
  savedByRole: RoleId;
  summary: string;
  bundlePrice: number;
  components: BooklistComponent[];
}

export interface SchoolBooklist {
  id: string;
  refCode: string; // e.g., BL-2026-001
  schoolId: string;
  academicYear: string;
  className: string;
  subject: string;
  title: string;
  version: number;
  status: BooklistStatus;
  bundlePrice: number; // Configurable bundle price (usually discounted sum)
  allowPartialFulfilment: boolean;
  components: BooklistComponent[];
  revisions: BooklistRevision[];
  notes?: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
}

// 03. Stock & Reservations
export type StockCondition = 'good' | 'damaged' | 'shelf_worn' | 'quarantine';

export interface StockRecord {
  id: string;
  itemId: string;
  branchId: string;
  bin: string;
  onHand: number; // Recorded physical stock (including damaged)
  reserved: number; // Held for orders/reservations
  damaged: number; // Non-sellable portion inside onHand
  dispatched: number; // Cumulative dispatched units (traceability)
  returned: number; // Cumulative returned units
  reorderPoint: number;
  condition: StockCondition;
  updatedAt: string;
}

export type ReservationStatus = 'active' | 'fulfilled' | 'released' | 'expired';

export interface StockReservation {
  id: string;
  refCode: string; // RES-xxxx
  itemId: string;
  branchId: string;
  quantity: number;
  schoolOrCustomer: string;
  orderId?: string;
  booklistId?: string;
  expiryDate: string;
  status: ReservationStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type StockMovementType =
  | 'opening'
  | 'purchase_receipt'
  | 'supplier_return'
  | 'reservation_hold'
  | 'reservation_release'
  | 'sale_dispatch'
  | 'transfer_out'
  | 'transfer_in'
  | 'customer_return'
  | 'damage_writeoff'
  | 'cycle_count_adjust'
  | 'order_reversal';

export interface StockMovement {
  id: string;
  refCode: string;
  itemId: string;
  branchId: string;
  type: StockMovementType;
  quantityDelta: number; // Signed delta for onHand (0 for reserve/release)
  reservedDelta?: number; // Signed delta for reserved
  referenceId?: string;
  referenceLabel?: string;
  note: string;
  actorRole: RoleId;
  createdAt: string;
}

// 04. Publisher & Purchasing
export type POStatus =
  | 'draft'
  | 'ordered'
  | 'partially_received'
  | 'received'
  | 'backordered'
  | 'cancelled';

export interface POLineItem {
  itemId: string;
  orderedQty: number;
  receivedQty: number;
  returnedToSupplierQty: number;
  unitRate: number;
  taxRate: number;
}

export interface PurchaseOrder {
  id: string;
  refCode: string; // PO-2026-001
  publisherId: string;
  branchId: string;
  requestRef?: string;
  expectedDate: string;
  status: POStatus;
  lines: POLineItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// 05. Counter & School Orders
export type OrderType = 'counter_pos' | 'school_order';
export type OrderStatus =
  | 'draft'
  | 'confirmed'
  | 'picking'
  | 'ready_pickup'
  | 'dispatched'
  | 'completed'
  | 'cancelled'
  | 'reversed';

export type PaymentMethod = 'cash' | 'upi' | 'card' | 'school_credit' | 'bank_transfer';
export type FulfilmentMode = 'pickup' | 'delivery' | 'counter';

export interface OrderLineItem {
  id: string;
  kind: 'item' | 'bundle_component';
  itemId: string;
  bundleId?: string; // Set when expanded from a school booklist
  bundleLabel?: string;
  quantity: number;
  reservedQty: number; // Tracks held stock to prevent double deduction
  fulfilledQty: number; // Tracks already dispatched stock
  unitPrice: number;
  discountPercent: number;
  taxRate: number;
  isOptionalSkipped?: boolean; // For partial bundle fulfilment
}

export interface PaymentEntry {
  id: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  recordedAt: string;
  simulatedNote: string;
}

export interface OrderRecord {
  id: string;
  refCode: string; // ORD-2026-001
  invoiceCode?: string;
  type: OrderType;
  branchId: string;
  schoolId?: string;
  customerName: string;
  customerPhone?: string;
  booklistId?: string;
  bundleQty?: number;
  fulfilmentMode: FulfilmentMode;
  status: OrderStatus;
  lines: OrderLineItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  payments: PaymentEntry[];
  paidTotal: number;
  dueAmount: number;
  dueDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// 06. Returns & Seasonal Planning
export type ReturnStatus = 'pending' | 'approved' | 'rejected' | 'completed';
export type ReturnCondition = 'resellable' | 'damaged' | 'wrong_edition' | 'defective';

export interface ReturnRecord {
  id: string;
  refCode: string; // RET-2026-001
  orderId: string;
  itemId: string;
  branchId: string;
  quantity: number;
  reason: string;
  condition: ReturnCondition;
  exchangeItemId?: string;
  refundAmount: number;
  status: ReturnStatus;
  eligibilityPassed: boolean;
  eligibilityNote: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SeasonalPlanEntry {
  id: string;
  academicYear: string;
  schoolId: string;
  className: string;
  subject: string;
  itemId: string;
  prevYearDemand: number;
  growthFactorPercent: number;
  safetyBuffer: number;
  manualOverrideQty?: number;
  notes?: string;
  updatedAt: string;
}

// Audit / Activity Log
export interface ActivityLog {
  id: string;
  timestamp: string;
  actorRole: RoleId;
  module:
    | 'catalogue'
    | 'booklists'
    | 'stock'
    | 'purchasing'
    | 'orders'
    | 'returns'
    | 'planning'
    | 'settings'
    | 'system';
  action: string;
  entityId?: string;
  entityRef?: string;
  summary: string;
}

// Settings & Business Profile
export interface NumberingSettings {
  bookPrefix: string;
  stationeryPrefix: string;
  booklistPrefix: string;
  reservationPrefix: string;
  poPrefix: string;
  orderPrefix: string;
  invoicePrefix: string;
  returnPrefix: string;
}

export interface BusinessRulesSettings {
  returnWindowDays: number;
  defaultBookTaxRate: number;
  defaultStationeryTaxRate: number;
  reservationExpiryDays: number;
  lowStockThresholdBuffer: number;
  defaultSeasonalGrowthPercent: number;
  defaultSafetyBufferQty: number;
  allowPartialBundleDefault: boolean;
}

export interface DictionariesSettings {
  grades: string[];
  subjects: string[];
  formats: string[];
  languages: string[];
  returnReasons: string[];
  bins: string[];
}

export interface BusinessProfile {
  companyName: string;
  tagline: string;
  branchDisplayName: string;
  address: string;
  cityState: string;
  phone: string;
  email: string;
  gstinDemo: string;
  receiptFooter: string;
}

export interface AppSettings {
  businessProfile: BusinessProfile;
  numbering: NumberingSettings;
  rules: BusinessRulesSettings;
  dictionaries: DictionariesSettings;
  currency: 'INR';
  theme: 'light' | 'dark';
  defaultBranchId: string;
  workingHours: string;
  notificationsEnabled: boolean;
}

export interface BookVerseStateData {
  schemaVersion: number;
  activeRole: RoleId;
  branches: Branch[];
  publishers: Publisher[];
  schools: SchoolAccount[];
  catalogue: CatalogueItem[];
  booklists: SchoolBooklist[];
  stock: StockRecord[];
  reservations: StockReservation[];
  stockMovements: StockMovement[];
  purchaseOrders: PurchaseOrder[];
  orders: OrderRecord[];
  returns: ReturnRecord[];
  seasonalPlans: SeasonalPlanEntry[];
  activities: ActivityLog[];
  settings: AppSettings;
}
