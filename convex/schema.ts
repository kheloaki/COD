import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

export const userRoles = v.union(
  v.literal("SUPER_ADMIN"),
  v.literal("BRAND_ADMIN"),
  v.literal("AGENT"),
);

export const departments = v.union(
  v.literal("DELIVERY"),
  v.literal("CALL_CENTER"),
  v.literal("MARKETING"),
);

export const orderStatuses = v.union(
  v.literal("LEAD"),
  v.literal("CONFIRMED"),
  v.literal("SHIPPED"),
  v.literal("DELIVERED"),
  v.literal("REFUSED"),
  v.literal("RETURNED"),
);

export const shipmentStatuses = v.union(
  v.literal("PENDING"),
  v.literal("IN_TRANSIT"),
  v.literal("DELIVERED"),
  v.literal("FAILED"),
  v.literal("RETURNED"),
);

export const productStatuses = v.union(
  v.literal("ACTIVE"),
  v.literal("DRAFT"),
  v.literal("ARCHIVED"),
);

export const callCenterScopes = v.union(
  v.literal("FOLLOW_UP_ONLY"),
  v.literal("CONFIRM_AND_FOLLOW_UP_ALL"),
  v.literal("CONFIRM_AND_FOLLOW_UP_CONFIRMED_ONLY"),
);

export const inventoryActions = v.union(
  v.literal("ADD"),
  v.literal("REMOVE"),
  v.literal("ADJUST"),
  v.literal("TRANSFER"),
);

export const mediaTypes = v.union(
  v.literal("IMAGE"),
  v.literal("VIDEO"),
  v.literal("DOCUMENT"),
);

const schema = defineSchema({
  ...authTables,

  users: defineTable({
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    role: v.optional(userRoles),
    tenantId: v.optional(v.id("tenants")),
    department: v.optional(departments),
    callCenterScope: v.optional(callCenterScopes),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    assignedWarehouseIds: v.optional(v.array(v.id("warehouses"))),
    assignedAreas: v.optional(v.array(v.string())),
    assignedProjectIds: v.optional(v.array(v.id("tenants"))),
  })
    .index("email", ["email"])
    .index("by_tenant", ["tenantId"])
    .index("by_role", ["role"])
    .index("by_department", ["department"]),

  callCenterAgentProfiles: defineTable({
    userId: v.id("users"),
    couldProcess: v.boolean(),
    workStartDate: v.optional(v.number()),
    profitConfirmed: v.number(),
    profitUpSell: v.number(),
    profitDownSell: v.number(),
    profitCrossSell: v.number(),
    profitDelivery: v.number(),
    monthlySalary: v.number(),
  }).index("by_user", ["userId"]),

  tenants: defineTable({
    slug: v.string(),
    name: v.string(),
    currency: v.string(),
    currencySymbol: v.optional(v.string()),
    currencyPosition: v.string(),
    locale: v.string(),
    description: v.optional(v.string()),
    contactEmail: v.optional(v.string()),
    contactPhone: v.optional(v.string()),
    contactAddress: v.optional(v.string()),
    contactCity: v.optional(v.string()),
    contactCountry: v.optional(v.string()),
    storeCategory: v.optional(v.string()),
    /** Fee credited per delivered order after confirmation (cents) */
    confirmationFeePerDelivered: v.optional(v.number()),
    freeShippingThreshold: v.optional(v.number()),
    defaultShippingFee: v.number(),
    taxRate: v.number(),
    taxIncluded: v.boolean(),
    paymentMethods: v.optional(v.any()),
    storeHours: v.optional(v.any()),
    minimumOrderAmount: v.number(),
    logoUrl: v.optional(v.string()),
    faviconUrl: v.optional(v.string()),
    brandColors: v.optional(v.any()),
    socialMedia: v.optional(v.any()),
    emailNotifications: v.optional(v.any()),
    pixels: v.optional(v.any()),
    isActive: v.boolean(),
  })
    .index("by_slug", ["slug"])
    .index("by_active", ["isActive"]),

  productCategories: defineTable({
    tenantId: v.id("tenants"),
    name: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
    position: v.number(),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_tenant_slug", ["tenantId", "slug"]),

  products: defineTable({
    tenantId: v.id("tenants"),
    title: v.string(),
    slug: v.string(),
    description: v.optional(v.string()),
    priceInt: v.number(),
    minPriceInt: v.optional(v.number()),
    compareAtPrice: v.optional(v.number()),
    saleLabel: v.optional(v.string()),
    stockQty: v.number(),
    locationStock: v.optional(v.any()),
    material: v.optional(v.string()),
    origin: v.optional(v.string()),
    subtitle: v.optional(v.string()),
    productKind: v.optional(v.string()),
    categoryId: v.optional(v.id("productCategories")),
    specs: v.optional(v.any()),
    details: v.optional(v.any()),
    status: productStatuses,
    imageUrl: v.optional(v.string()),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_tenant_slug", ["tenantId", "slug"])
    .index("by_tenant_status", ["tenantId", "status"])
    .index("by_category", ["categoryId"]),

  productOptions: defineTable({
    productId: v.id("products"),
    name: v.string(),
    type: v.optional(v.string()),
    values: v.any(),
    position: v.number(),
  }).index("by_product", ["productId"]),

  productVariants: defineTable({
    productId: v.id("products"),
    name: v.string(),
    sku: v.optional(v.string()),
    priceInt: v.number(),
    stockQty: v.number(),
    locationStock: v.optional(v.any()),
    optionValues: v.optional(v.any()),
    position: v.number(),
  })
    .index("by_product", ["productId"])
    .index("by_sku", ["sku"]),

  customers: defineTable({
    tenantId: v.id("tenants"),
    fullName: v.string(),
    phone: v.string(),
    city: v.optional(v.string()),
    address1: v.string(),
    address2: v.optional(v.string()),
    notes: v.optional(v.string()),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_tenant_phone", ["tenantId", "phone"]),

  warehouses: defineTable({
    tenantId: v.id("tenants"),
    name: v.string(),
    country: v.string(),
    city: v.string(),
    address: v.optional(v.string()),
    isActive: v.boolean(),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_tenant_active", ["tenantId", "isActive"]),

  orders: defineTable({
    tenantId: v.id("tenants"),
    orderNumber: v.string(),
    status: orderStatuses,
    source: v.optional(v.string()),
    customerId: v.id("customers"),
    warehouseId: v.optional(v.id("warehouses")),
    subtotal: v.number(),
    deliveryFee: v.number(),
    total: v.number(),
    notes: v.optional(v.string()),
    statusNotes: v.optional(v.any()),
    callbackTime: v.optional(v.number()),
    assignedAgentId: v.optional(v.id("users")),
    /** Ozon Express / courier tracking */
    deliveryCourier: v.optional(v.string()),
    deliveryTrackingId: v.optional(v.string()),
    deliverySubmittedAt: v.optional(v.number()),
    deliveryLastError: v.optional(v.string()),
    ozonStatusPollActive: v.optional(v.boolean()),
    ozonLastStatusPollAt: v.optional(v.number()),
    ozonLastStatusLabel: v.optional(v.string()),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_order_number", ["orderNumber"])
    .index("by_tenant_status", ["tenantId", "status"])
    .index("by_customer", ["customerId"])
    .index("by_agent", ["assignedAgentId"])
    .index("by_warehouse", ["warehouseId"])
    .index("by_ozon_poll", ["ozonStatusPollActive"]),

  orderItems: defineTable({
    orderId: v.id("orders"),
    productId: v.id("products"),
    variantId: v.optional(v.id("productVariants")),
    quantity: v.number(),
    priceInt: v.number(),
    originalPriceInt: v.optional(v.number()),
    subtotal: v.number(),
    notes: v.optional(v.string()),
  })
    .index("by_order", ["orderId"])
    .index("by_product", ["productId"])
    .index("by_variant", ["variantId"]),

  shipments: defineTable({
    orderId: v.id("orders"),
    courier: v.string(),
    trackingNumber: v.optional(v.string()),
    status: shipmentStatuses,
    deliveryCost: v.number(),
    failureReason: v.optional(v.string()),
    shippedAt: v.optional(v.number()),
    deliveredAt: v.optional(v.number()),
    providerStatusLabel: v.optional(v.string()),
    lastSyncedAt: v.optional(v.number()),
    lastError: v.optional(v.string()),
  })
    .index("by_order", ["orderId"])
    .index("by_status", ["status"])
    .index("by_tracking", ["trackingNumber"]),

  /** Per-tenant delivery / courier integrations (e.g. Ozon Express) */
  integrations: defineTable({
    tenantId: v.id("tenants"),
    provider: v.string(), // "ozon_express" | future carriers
    enabled: v.boolean(),
    customerId: v.optional(v.string()),
    apiKey: v.optional(v.string()),
    defaultCityId: v.optional(v.string()),
    /** JSON string of city name → Ozon id (object keys can't be non-ASCII in Convex) */
    cityMapJson: v.optional(v.string()),
    storeName: v.optional(v.string()),
    storePhone: v.optional(v.string()),
    lastError: v.optional(v.string()),
    connectedAt: v.optional(v.number()),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_tenant_provider", ["tenantId", "provider"])
    .index("by_provider_enabled", ["provider", "enabled"]),

  /** CRM delivery cities — linked optionally to Ozon Express parcel-city IDs */
  deliveryCities: defineTable({
    tenantId: v.id("tenants"),
    name: v.string(),
    ozonExpressCityId: v.optional(v.string()),
    /** Optional delivery fee override in cents */
    deliveryFee: v.optional(v.number()),
    isActive: v.boolean(),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_tenant_name", ["tenantId", "name"])
    .index("by_tenant_active", ["tenantId", "isActive"]),

  codRemittances: defineTable({
    tenantId: v.id("tenants"),
    courier: v.string(),
    reference: v.optional(v.string()),
    amount: v.number(),
    receivedAt: v.optional(v.number()),
    notes: v.optional(v.string()),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_courier", ["courier"]),

  /** Ozon Express bons de livraison (BL) */
  ozonDeliveryNotes: defineTable({
    tenantId: v.id("tenants"),
    ref: v.string(),
    pdfStandard: v.string(),
    pdfTicketsA4: v.string(),
    pdfTickets10cm: v.string(),
    parcelCount: v.number(),
    /** JSON array of { orderId, orderNumber, trackingNumber } */
    parcelsJson: v.string(),
    createdByUserId: v.optional(v.id("users")),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_tenant_ref", ["tenantId", "ref"]),

  media: defineTable({
    tenantId: v.id("tenants"),
    url: v.string(),
    filename: v.optional(v.string()),
    mimeType: v.optional(v.string()),
    fileSize: v.optional(v.number()),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    alt: v.optional(v.string()),
    type: mediaTypes,
    position: v.number(),
    productId: v.optional(v.id("products")),
    variantId: v.optional(v.id("productVariants")),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_product", ["productId"])
    .index("by_variant", ["variantId"]),

  inventoryHistory: defineTable({
    tenantId: v.id("tenants"),
    productId: v.id("products"),
    variantId: v.optional(v.id("productVariants")),
    warehouseId: v.optional(v.id("warehouses")),
    action: inventoryActions,
    quantity: v.number(),
    previousQty: v.number(),
    newQty: v.number(),
    notes: v.optional(v.string()),
    userId: v.optional(v.id("users")),
  })
    .index("by_tenant", ["tenantId"])
    .index("by_product", ["productId"])
    .index("by_variant", ["variantId"])
    .index("by_warehouse", ["warehouseId"]),
});

export default schema;
