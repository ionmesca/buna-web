import { describe, expect, test } from "vitest"
import { renderApi, typeOf } from "./api.generator.ts"

describe("api generator", () => {
	test("turns Convex validators into TypeScript types", () => {
		expect(
			typeOf({
				type: "object",
				value: {
					itemId: { fieldType: { type: "id", tableName: "shoppingItems" }, optional: false },
					view: {
						fieldType: {
							type: "union",
							value: [
								{ type: "literal", value: "mcp" },
								{ type: "literal", value: "full" },
							],
						},
						optional: true,
					},
					counts: {
						fieldType: {
							type: "record",
							keys: { type: "string" },
							values: { fieldType: { type: "number" } },
						},
						optional: false,
					},
					"weird-name": { fieldType: { type: "any" }, optional: true },
				},
			}),
		).toBe(
			'{ counts: Record<string, number>; itemId: Id<"shoppingItems">; view?: "mcp" | "full"; "weird-name"?: unknown }',
		)
	})

	test("leaves out the bridge-proof arguments only backend bridges send", () => {
		const out = renderApi({
			source: { branch: "b", commit: "0123456789abcdef" },
			functions: [
				{
					identifier: "agent/chat.js:listMessages",
					functionType: "Query",
					args: {
						type: "object",
						value: {
							limit: { fieldType: { type: "number" }, optional: true },
							authProof: { fieldType: { type: "string" }, optional: true },
						},
					},
					returns: { type: "any" },
				},
			],
		})
		expect(out).toContain(
			"\tagent: {\n\t\tchat: {\n\t\t\tlistMessages: Q<{ limit?: number }, unknown>",
		)
	})

	test("refuses an empty spec instead of writing an empty api", () => {
		expect(() => renderApi({ source: { branch: "b", commit: "c" }, functions: [] })).toThrow(
			/empty/,
		)
	})
})
