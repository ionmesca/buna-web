// self-host/convex/_generated/api.d.ts, as `npx convex dev` writes it: the types of every module of the
// self-hosted backend. That command needs a deployment; `bun run gen` doesn't, and writes the same file,
// so an install never finds it behind and changes it.
import { readdirSync } from "node:fs"

/** The modules Convex lists: not its own files, tests, the schema or a config. */
export function modulesIn(convexDir: string): string[] {
	return readdirSync(convexDir, { recursive: true, encoding: "utf8" })
		.map((file) => file.replaceAll("\\", "/"))
		.filter((file) => /^[^.]+\.ts$/.test(file) && !/^(_generated\/|schema\.ts$)/.test(file))
		.map((file) => file.replace(/\.ts$/, ""))
		.sort()
}

export function renderApi(modules: string[]): string {
	const nameOf = (module: string) => module.replaceAll("/", "_")
	const imports = modules.map((m) => `import type * as ${nameOf(m)} from "../${m}.js";\n`)
	const types = modules.map((m) => `  ${m.includes("/") ? `"${m}"` : m}: typeof ${nameOf(m)};\n`)
	return `${HEAD}${imports.join("")}${MIDDLE}${types.join("")}${TAIL}`
}

// The text around the lists, as convex 1.48 writes it. It changes with convex.config.ts (the components at the
// end) or a new convex version: then take it over from what `npx convex dev` writes.
const HEAD = `/* eslint-disable */
/**
 * Generated \`api\` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run \`npx convex dev\`.
 * @module
 */

`

const MIDDLE = `
import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
`

const TAIL = `}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * \`\`\`js
 * const myFunctionReference = api.myModule.myFunction;
 * \`\`\`
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * \`\`\`js
 * const myFunctionReference = internal.myModule.myFunction;
 * \`\`\`
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
};
`
