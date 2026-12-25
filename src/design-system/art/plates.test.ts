// Mirrors native DishKindTests (BunaNativeTests/DoodleTests.swift) so a recipe wears the same
// plate on the web and on the iPhone.
import { existsSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { DOODLES } from "./doodles.art"
import { DISH_KINDS, dishKind, PLATES, plateFor, plateLayout } from "./plates"

const cases: Array<[string, string]> = [
	["Lemon farfalle", "pasta"],
	["SPAGHETTI alle vongole", "pasta"],
	["Nonna's baked cod", "fish"],
	["Pan-fried sea bass", "fish"],
	["Greek salad", "greens"],
	["Carrot and ginger soup", "soup"],
	["Shakshuka", "egg"],
	["Weekend focaccia", "bread"],
	["Harissa chickpeas", "spicy"],
	["Beef ragù & pappardelle", "pasta"],
	["Mac & cheese", "pasta"],
	["Whole roast sea bream", "fish"],
	["Red lentil dhal", "soup"],
	["Jalapeño poppers", "spicy"],
	["Everything bagels", "bread"],
	["Banana pancakes", "pancakes"],
	["Margherita pizza", "pizza"],
	["Pork chops", "meat"],
	["Beef ragù", "meat"],
	["Mushroom risotto", "mushroom"],
	["Roast tomatoes", "tomato"],
	["Crispy tofu power bowl", "greens"],
]

const lastNamedWins: Array<[string, string]> = [
	["Avocado & egg toast", "bread"],
	["Pesto pasta salad", "greens"],
	["Salmon pasta", "pasta"],
	["Kale caesar with poached egg", "egg"],
	["Salmon, poached in wine", "fish"],
	["Chicken souvlaki", "skewer"],
	["Lemon chicken", "chicken"],
	["Chicken with lemon", "lemon"],
	["Spaghetti and meatballs", "meat"],
	["Tomato soup", "soup"],
	// Two phrases ending together: the longer wins, so a steak is meat only on its own.
	["Steak frites", "meat"],
	["Tuna steak", "fish"],
	["Grilled salmon steaks", "fish"],
	["Mushroom steaks", "mushroom"],
	["Broccoli steaks", "greens"],
	["Cauliflower steak", "greens"],
]

const unknown = [
	"Aunt Mira's thing",
	"Sunday ragù",
	"Eggplant parmigiana",
	"Toasted sesame noodles",
	"Poached pears",
	"Scrambled tofu",
	"Buffalo cauliflower wings",
	"",
]

describe("dishKind", () => {
	it.each(cases)("reads %s as %s", (title, kind) => expect(dishKind(title)).toBe(kind))
	it.each(lastNamedWins)("lets the last-named kind win in %s", (title, kind) =>
		expect(dishKind(title)).toBe(kind),
	)
	it.each(unknown)("serves %j on the plain plate", (title) =>
		expect(dishKind(title)).toBe("unknown"),
	)

	it("treats cooking methods, sauces and bare bowls as no dish", () => {
		expect(dishKind("Grilled salmon")).toBe("fish")
		expect(dishKind("Spaghetti marinara")).toBe("pasta")
		expect(dishKind("Ramen bowl")).toBe("soup")
	})

	it("serves an unknown or missing title on the plain lip-line plate with no drawing", () => {
		expect(plateFor(null)).toEqual(PLATES.unknown)
		expect(PLATES.unknown.id).toBe("side-lipline-ink")
		expect(PLATES.unknown.doodle).toBeUndefined()
	})
})

describe("plates", () => {
	it("ships both sizes of every plate the rule can return", () => {
		for (const kind of DISH_KINDS)
			for (const file of [`${PLATES[kind].id}.webp`, `${PLATES[kind].id}-512.webp`])
				expect(existsSync(join("public/art/plates", file)), file).toBe(true)
	})

	it("draws every known kind with a drawing that exists", () => {
		for (const kind of DISH_KINDS.filter((k) => k !== "unknown"))
			expect(DOODLES[PLATES[kind].doodle ?? ""], kind).toBeDefined()
	})

	it("sizes the drawing from the frame like native, and never under 20 px", () => {
		const pasta = PLATES.pasta
		// A square card 300 tall: the plate's square is 300, the drawing 0.75 × rim × 300.
		expect(plateLayout(pasta, 300, 300).drawing).toBeCloseTo(84.285, 2)
		expect(plateLayout(pasta, 300, 300).lineWidth).toBe(3.4)
		// Wider than 2:1 fills the width: 800 × 300 has a 400 square.
		expect(plateLayout(pasta, 800, 300).drawing).toBeCloseTo(112.38, 2)
		// A narrow Plan card, 136 × 68: native's 17.2 px would not read.
		expect(plateLayout(PLATES.tomato, 136, 68).drawing).toBe(20)
		expect(plateLayout(pasta, 300, 300).zoom).toBe(1)
		expect(plateLayout(PLATES.unknown, 300, 300).doodle).toBeUndefined()
	})

	it("comes closer in a row's thumb: the plate fills the tile and every drawing reads", () => {
		for (const kind of DISH_KINDS)
			for (const side of [28, 40, 56, 72]) {
				const { zoom, doodle, drawing, lineWidth } = plateLayout(PLATES[kind], side, side)
				// The whole plate, rim included, just inside the tile's edges.
				expect(2 * PLATES[kind].rim * zoom, kind).toBeCloseTo(0.94, 5)
				expect(DOODLES[doodle ?? ""], kind).toBeDefined()
				expect(drawing / side).toBeCloseTo(0.62, 5)
				expect((lineWidth * drawing) / 120).toBeGreaterThanOrEqual(1.399)
			}
		// A dish the title does not name holds a spoon in a row, and only there.
		expect(plateLayout(PLATES.unknown, 56, 56).doodle).toBe("wooden-spoon")
	})
})
