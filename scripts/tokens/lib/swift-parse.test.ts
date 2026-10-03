import { describe, expect, it } from "vitest"
import { ExtractError, numericLets, resolvedLets } from "./swift-parse.ts"

describe("swift-parse", () => {
	it("numericLets reads literals and refuses an expression it would misread", () => {
		expect(
			numericLets("static let xs: CGFloat = 4\nstatic let sm: CGFloat = 8", "CGFloat", 2, "S"),
		).toEqual({
			xs: 4,
			sm: 8,
		})
		expect(() => numericLets("static let xs: CGFloat = 4 * 2", "CGFloat", 1, "S")).toThrow(
			ExtractError,
		)
	})

	it("resolvedLets evaluates native relationships instead of re-deriving them", () => {
		const body = [
			"static let tileGap: CGFloat = Spacing.md",
			"static let panelRadius: CGFloat = Radius.card + tileGap",
			"static let tileHeight: CGFloat = 64 // comment",
			"static let half: CGFloat = tileHeight / 2",
		].join("\n")
		const scope = { Spacing: { md: 12 }, Radius: { card: 16 } }
		expect(resolvedLets(body, "CGFloat", scope, "P")).toEqual({
			tileGap: 12,
			panelRadius: 28,
			tileHeight: 64,
			half: 32,
		})
	})

	it("resolvedLets fails loudly on a name it cannot resolve or a form it does not know", () => {
		expect(() =>
			resolvedLets("static let gap: CGFloat = Spacing.huge", "CGFloat", { Spacing: {} }, "B"),
		).toThrow(ExtractError)
		expect(() => resolvedLets("static let gap: CGFloat = max(4, 8)", "CGFloat", {}, "B")).toThrow(
			ExtractError,
		)
	})
})
