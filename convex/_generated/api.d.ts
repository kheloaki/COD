/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as categories from "../categories.js";
import type * as cities from "../cities.js";
import type * as crons from "../crons.js";
import type * as currency from "../currency.js";
import type * as customers from "../customers.js";
import type * as dashboard from "../dashboard.js";
import type * as deliveryNotes from "../deliveryNotes.js";
import type * as http from "../http.js";
import type * as integrations from "../integrations.js";
import type * as lib_orderHelpers from "../lib/orderHelpers.js";
import type * as lib_ozon from "../lib/ozon.js";
import type * as lib_ozonCityMapData from "../lib/ozonCityMapData.js";
import type * as lib_permissions from "../lib/permissions.js";
import type * as lib_serialize from "../lib/serialize.js";
import type * as media from "../media.js";
import type * as orders from "../orders.js";
import type * as ozon from "../ozon.js";
import type * as products from "../products.js";
import type * as stock from "../stock.js";
import type * as store from "../store.js";
import type * as tenants from "../tenants.js";
import type * as users from "../users.js";
import type * as variants from "../variants.js";
import type * as warehouses from "../warehouses.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  categories: typeof categories;
  cities: typeof cities;
  crons: typeof crons;
  currency: typeof currency;
  customers: typeof customers;
  dashboard: typeof dashboard;
  deliveryNotes: typeof deliveryNotes;
  http: typeof http;
  integrations: typeof integrations;
  "lib/orderHelpers": typeof lib_orderHelpers;
  "lib/ozon": typeof lib_ozon;
  "lib/ozonCityMapData": typeof lib_ozonCityMapData;
  "lib/permissions": typeof lib_permissions;
  "lib/serialize": typeof lib_serialize;
  media: typeof media;
  orders: typeof orders;
  ozon: typeof ozon;
  products: typeof products;
  stock: typeof stock;
  store: typeof store;
  tenants: typeof tenants;
  users: typeof users;
  variants: typeof variants;
  warehouses: typeof warehouses;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
