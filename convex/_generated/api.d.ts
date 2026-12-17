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
import type * as budget from "../budget.js";
import type * as cake from "../cake.js";
import type * as gifts from "../gifts.js";
import type * as groups from "../groups.js";
import type * as guests from "../guests.js";
import type * as messages from "../messages.js";
import type * as planner from "../planner.js";
import type * as seating from "../seating.js";
import type * as seed from "../seed.js";
import type * as settings from "../settings.js";
import type * as vendors from "../vendors.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  budget: typeof budget;
  cake: typeof cake;
  gifts: typeof gifts;
  groups: typeof groups;
  guests: typeof guests;
  messages: typeof messages;
  planner: typeof planner;
  seating: typeof seating;
  seed: typeof seed;
  settings: typeof settings;
  vendors: typeof vendors;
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
