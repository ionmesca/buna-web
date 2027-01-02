/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as activityEvents from "../activityEvents.js";
import type * as admin from "../admin.js";
import type * as agent_chat from "../agent/chat.js";
import type * as agent_chatAttachments from "../agent/chatAttachments.js";
import type * as agent_live from "../agent/live.js";
import type * as agent_onboarding from "../agent/onboarding.js";
import type * as agent_preflight from "../agent/preflight.js";
import type * as agent_proactive from "../agent/proactive.js";
import type * as agent_proposals from "../agent/proposals.js";
import type * as agent_sessions from "../agent/sessions.js";
import type * as agents from "../agents.js";
import type * as auth from "../auth.js";
import type * as bearerAuth from "../bearerAuth.js";
import type * as billing from "../billing.js";
import type * as billing_withdrawals from "../billing/withdrawals.js";
import type * as catalog from "../catalog.js";
import type * as changeLog from "../changeLog.js";
import type * as collections from "../collections.js";
import type * as context_docs from "../context/docs.js";
import type * as cookLogs from "../cookLogs.js";
import type * as custom_bearerAuth from "../custom/bearerAuth.js";
import type * as custom_bunaTools from "../custom/bunaTools.js";
import type * as custom_dataExport from "../custom/dataExport.js";
import type * as custom_selfHost from "../custom/selfHost.js";
import type * as custom_starterRecipes from "../custom/starterRecipes.js";
import type * as custom_users from "../custom/users.js";
import type * as dataExport from "../dataExport.js";
import type * as householdInvites from "../householdInvites.js";
import type * as householdMembers from "../householdMembers.js";
import type * as households from "../households.js";
import type * as http from "../http.js";
import type * as importJobs from "../importJobs.js";
import type * as kitchen from "../kitchen.js";
import type * as kitchenDinners from "../kitchenDinners.js";
import type * as lib_agentActivity from "../lib/agentActivity.js";
import type * as lib_agentCalls from "../lib/agentCalls.js";
import type * as lib_agentHome from "../lib/agentHome.js";
import type * as lib_agentKeys from "../lib/agentKeys.js";
import type * as lib_agentKitchen from "../lib/agentKitchen.js";
import type * as lib_agentReads from "../lib/agentReads.js";
import type * as lib_agentRecipes from "../lib/agentRecipes.js";
import type * as lib_agentTools from "../lib/agentTools.js";
import type * as lib_agentUndo from "../lib/agentUndo.js";
import type * as lib_agentWrites from "../lib/agentWrites.js";
import type * as lib_aisle from "../lib/aisle.js";
import type * as lib_bunaRecipes from "../lib/bunaRecipes.js";
import type * as lib_catalogAbout from "../lib/catalogAbout.js";
import type * as lib_extra from "../lib/extra.js";
import type * as lib_hash from "../lib/hash.js";
import type * as lib_home from "../lib/home.js";
import type * as lib_host from "../lib/host.js";
import type * as lib_ingredientLine from "../lib/ingredientLine.js";
import type * as lib_kitchen from "../lib/kitchen.js";
import type * as lib_kitchenDinners from "../lib/kitchenDinners.js";
import type * as lib_kitchenFacts from "../lib/kitchenFacts.js";
import type * as lib_kitchenFood from "../lib/kitchenFood.js";
import type * as lib_mcp from "../lib/mcp.js";
import type * as lib_mealGroceries from "../lib/mealGroceries.js";
import type * as lib_nameKey from "../lib/nameKey.js";
import type * as lib_pictures from "../lib/pictures.js";
import type * as lib_policy from "../lib/policy.js";
import type * as lib_recipeInput from "../lib/recipeInput.js";
import type * as lib_shoppingLines from "../lib/shoppingLines.js";
import type * as lib_toolInput from "../lib/toolInput.js";
import type * as lib_world from "../lib/world.js";
import type * as mealShoppingSync from "../mealShoppingSync.js";
import type * as mealSlots from "../mealSlots.js";
import type * as pantryItems from "../pantryItems.js";
import type * as recipes from "../recipes.js";
import type * as rules from "../rules.js";
import type * as selfHost from "../selfHost.js";
import type * as sharedShoppingList from "../sharedShoppingList.js";
import type * as shoppingItems from "../shoppingItems.js";
import type * as shoppingLists from "../shoppingLists.js";
import type * as signInOptions from "../signInOptions.js";
import type * as starterRecipes from "../starterRecipes.js";
import type * as tools from "../tools.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  activityEvents: typeof activityEvents;
  admin: typeof admin;
  "agent/chat": typeof agent_chat;
  "agent/chatAttachments": typeof agent_chatAttachments;
  "agent/live": typeof agent_live;
  "agent/onboarding": typeof agent_onboarding;
  "agent/preflight": typeof agent_preflight;
  "agent/proactive": typeof agent_proactive;
  "agent/proposals": typeof agent_proposals;
  "agent/sessions": typeof agent_sessions;
  agents: typeof agents;
  auth: typeof auth;
  bearerAuth: typeof bearerAuth;
  billing: typeof billing;
  "billing/withdrawals": typeof billing_withdrawals;
  catalog: typeof catalog;
  changeLog: typeof changeLog;
  collections: typeof collections;
  "context/docs": typeof context_docs;
  cookLogs: typeof cookLogs;
  "custom/bearerAuth": typeof custom_bearerAuth;
  "custom/bunaTools": typeof custom_bunaTools;
  "custom/dataExport": typeof custom_dataExport;
  "custom/selfHost": typeof custom_selfHost;
  "custom/starterRecipes": typeof custom_starterRecipes;
  "custom/users": typeof custom_users;
  dataExport: typeof dataExport;
  householdInvites: typeof householdInvites;
  householdMembers: typeof householdMembers;
  households: typeof households;
  http: typeof http;
  importJobs: typeof importJobs;
  kitchen: typeof kitchen;
  kitchenDinners: typeof kitchenDinners;
  "lib/agentActivity": typeof lib_agentActivity;
  "lib/agentCalls": typeof lib_agentCalls;
  "lib/agentHome": typeof lib_agentHome;
  "lib/agentKeys": typeof lib_agentKeys;
  "lib/agentKitchen": typeof lib_agentKitchen;
  "lib/agentReads": typeof lib_agentReads;
  "lib/agentRecipes": typeof lib_agentRecipes;
  "lib/agentTools": typeof lib_agentTools;
  "lib/agentUndo": typeof lib_agentUndo;
  "lib/agentWrites": typeof lib_agentWrites;
  "lib/aisle": typeof lib_aisle;
  "lib/bunaRecipes": typeof lib_bunaRecipes;
  "lib/catalogAbout": typeof lib_catalogAbout;
  "lib/extra": typeof lib_extra;
  "lib/hash": typeof lib_hash;
  "lib/home": typeof lib_home;
  "lib/host": typeof lib_host;
  "lib/ingredientLine": typeof lib_ingredientLine;
  "lib/kitchen": typeof lib_kitchen;
  "lib/kitchenDinners": typeof lib_kitchenDinners;
  "lib/kitchenFacts": typeof lib_kitchenFacts;
  "lib/kitchenFood": typeof lib_kitchenFood;
  "lib/mcp": typeof lib_mcp;
  "lib/mealGroceries": typeof lib_mealGroceries;
  "lib/nameKey": typeof lib_nameKey;
  "lib/pictures": typeof lib_pictures;
  "lib/policy": typeof lib_policy;
  "lib/recipeInput": typeof lib_recipeInput;
  "lib/shoppingLines": typeof lib_shoppingLines;
  "lib/toolInput": typeof lib_toolInput;
  "lib/world": typeof lib_world;
  mealShoppingSync: typeof mealShoppingSync;
  mealSlots: typeof mealSlots;
  pantryItems: typeof pantryItems;
  recipes: typeof recipes;
  rules: typeof rules;
  selfHost: typeof selfHost;
  sharedShoppingList: typeof sharedShoppingList;
  shoppingItems: typeof shoppingItems;
  shoppingLists: typeof shoppingLists;
  signInOptions: typeof signInOptions;
  starterRecipes: typeof starterRecipes;
  tools: typeof tools;
  users: typeof users;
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

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
};
