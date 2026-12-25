export type PartCategory =
  | "bumper"
  | "headlight"
  | "taillight"
  | "hood"
  | "fender"
  | "door"
  | "mirror"
  | "grille"
  | "trunk"
  | "foglamp"
  | "accessories";

export type OrderStatus =
  | "registered"
  | "pending_payment"
  | "reviewing"
  | "ready_to_ship"
  | "completed"
  | "cancelled"
  | "pending"
  | "confirmed"
  | "shipped";

export type PaymentMethod = "online_demo" | "card_to_card" | "phone";

export type PaymentStatus =
  | "pending"
  | "simulated_paid"
  | "receipt_uploaded"
  | "awaiting_call"
  | "cancelled";

export type ShippingMethod = "barbari" | "tipax" | "post" | "tehran_courier";

export type ShippingStatus =
  | "pending"
  | "processing"
  | "ready"
  | "shipped"
  | "delivered";

export type DiscountType = "percent" | "fixed";
export type DiscountScope = "all" | "category" | "product" | "group";

export interface Car {
  id: number;
  slug: string;
  nameFa: string;
  nameEn: string;
  manufacturer: string;
  bodyStyle: string;
  years: string;
  tagline: string;
  imageUrl: string;
  accentColor: string;
  sortOrder: number;
  isActive: boolean;
  partCount?: number;
  inStockCount?: number;
}

export interface Part {
  id: number;
  sku: string;
  carId: number;
  carSlug?: string;
  carNameFa?: string;
  carManufacturer?: string;
  compatibleCarIds: number[];
  compatibleCarNames: string[];
  compatibleCarSlugs: string[];
  category: PartCategory;
  nameFa: string;
  brandOrigin: string;
  materialNote: string;
  colorStatus: string;
  side: string;
  priceToman: number;
  discountPercent: number;
  discountAmountToman: number;
  discountExpiresAt: string | null;
  discountCampaignTitle: string | null;
  finalPriceToman: number;
  stockCount: number;
  isAvailable: boolean;
  soldCount: number;
  imageUrl: string;
  galleryUrls: string[];
  weightKg: number;
  description: string;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DiscountCampaign {
  id: number;
  title: string;
  type: DiscountType;
  value: number;
  scope: DiscountScope;
  targetCategory: PartCategory | null;
  targetPartIds: number[];
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserPublic {
  id: number;
  username: string;
  displayName: string;
  role: string;
  totpEnabled: boolean;
  remainingRecoveryCodesCount?: number;
}

export interface OrderItem {
  id: number;
  orderId: number;
  partId: number | null;
  partName: string;
  carName: string;
  sku: string;
  unitPriceToman: number;
  discountPercent: number;
  finalUnitPriceToman: number;
  quantity: number;
  lineTotalToman: number;
}

export interface Order {
  id: number;
  customerId?: number | null;
  trackingCode: string;
  customerName: string;
  customerPhone: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  note: string;
  shippingMethod: ShippingMethod;
  shippingStatus: ShippingStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  receiptImageUrl: string;
  subtotalToman: number;
  discountToman: number;
  totalToman: number;
  status: OrderStatus;
  createdAt: string;
  items: OrderItem[];
}

export interface CustomerAddress {
  id: string;
  label: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
  isDefault: boolean;
}

export interface CustomerSummary {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  orderCount: number;
  totalSpentToman: number;
  lastOrderAt: string | null;
  status: "active" | "inactive";
  source: "account" | "order";
}

export interface StoreSettings {
  allOutOfStock: boolean;
  storeName: string;
  storeTagline: string;
  announcementText: string;
  contactPhone: string;
  contactAddress: string;
  contactHours: string;
  cardNumberDemo: string;
  cardHolderDemo: string;
  shippingNote: string;
}

export interface AuditLog {
  id: number;
  actorUsername: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  ipAddress: string;
  createdAt: string;
}

export interface CartItem {
  partId: number;
  sku: string;
  nameFa: string;
  carNameFa: string;
  imageUrl: string;
  priceToman: number;
  discountPercent: number;
  finalPriceToman: number;
  stockCount: number;
  isAvailable: boolean;
  quantity: number;
}
