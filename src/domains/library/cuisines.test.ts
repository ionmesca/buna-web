import { readdirSync } from "node:fs"
import { expect, test } from "vitest"
import { cuisineName } from "./cuisine-name"
import { DISHES, dishOf } from "./cuisines"
import { FOODS } from "./foods"

test("a cuisine has one name, however a recipe writes it", () => {
	expect(["italian", "Italian", " italian "].map(cuisineName)).toEqual(Array(3).fill("Italian"))
	const ways = ["middle eastern", "Middle Eastern", "middle-eastern", "Middle  eastern"]
	expect(ways.map(cuisineName)).toEqual(Array(4).fill("Middle Eastern"))
	expect(cuisineName("österreichisch")).toBe("Österreichisch")
	expect(cuisineName(" - ")).toBe("")
})

test("a dish in a cuisine's style belongs to that cuisine, and a word for none is no cuisine", () => {
	const ways = ["Italian-inspired", "italian style", "Italian Inspired"]
	expect(ways.map(cuisineName)).toEqual(Array(3).fill("Italian"))
	expect(cuisineName("East Asian-inspired")).toBe("East Asian")
	const none =
		"none,Other,unknown,N/A,N.A.,Not specified,Unspecified,No cuisine,Various,Home Style,Family-style"
	expect(none.split(",").map(cuisineName).join("")).toBe("")
	expect(cuisineName("Hong Kong-style")).toBe("Hong Kong")
	expect(cuisineName("Italian cuisine")).toBe("Italian")
	expect(cuisineName("International")).toBe("International")
})

test.each([
	["Italian", "pizza"],
	["Tex Mex", "nachos"],
	["Provençal", "croissant"],
	["Mexican-American", "taco"],
	// Words inside other cuisines' names.
	["Latin American", "empanada"],
	["Middle Eastern", "falafel"],
	["Central Asian", "plov"],
	["Southeast Asian", "noodles"],
	["South East Asian", "noodles"],
	["East Asian", "rice-bowl"],
	["West Asian", "falafel"],
	["Eastern European", "pierogi"],
	["Southern European", "cheese"],
	["Southern", "cornbread"],
	["North African", "couscous"],
	["South African", "bunny-chow"],
	["African American", "cornbread"],
	["Native American", "cornbread"],
	["American Indian", "cornbread"],
	["Anglo Indian", "samosa"],
	["Cape Malay", "bunny-chow"],
	["Pennsylvania Dutch", "pretzel"],
	["Swiss German", "fondue"],
	["US", "burger"],
	["Central American", "tamale"],
	["South Indian", "dosa"],
	["West Indian", "coconut"],
	["Saudi Arabian", "dallah"],
	["International", undefined],
	["Modern", undefined],
	["Romantic", undefined],
])("%s goes by: %s", (cuisine, dish) => {
	expect(dishOf(cuisine)).toBe(dish)
})

// The cuisines Buna's own recipes are filed under ("International" keeps the globe).
const OWN =
	"Italian, American, British, Irish, French, Spanish, Portuguese, Greek, Turkish, Lebanese, Israeli, Moroccan, Persian, Middle Eastern, Indian, Pakistani, Sri Lankan, Thai, Vietnamese, Indonesian, Malaysian, Filipino, Chinese, Japanese, Korean, Mexican, Peruvian, Brazilian, Argentinian, Caribbean, West African, Ethiopian, Romanian, Russian, Ukrainian, Polish, Hungarian, Georgian, German, Austrian, Nordic"

test("each of Buna's own cuisines has a dish, and no two share one", () => {
	const dishes = OWN.split(", ").map(dishOf)
	expect(dishes).not.toContain(undefined)
	expect(new Set(dishes).size).toBe(dishes.length)
})

test("every dish and every main ingredient has its picture, and no picture is left over", () => {
	const pictures = (folder: string) => readdirSync(`public/art/${folder}`).sort()
	const files = (ids: string[]) => ids.map((id) => `${id}.webp`).sort()
	expect(pictures("cuisine")).toEqual(files([...new Set(DISHES.map(([dish]) => dish))]))
	expect(pictures("food")).toEqual(files(FOODS.map(({ id }) => id)))
})
