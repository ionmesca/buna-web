import { expect, test } from "vitest"
import { parseSearch, searchText, stringifySearch } from "./search-params"

const stateOf = (search: string) =>
	searchText((parseSearch(search) as Record<string, unknown>).state)

const throughTheRouter = (value: string) => {
	let search = `?state=${encodeURIComponent(value)}`
	// The address is read, written again, and read again on the way back from sign-in.
	for (let trip = 0; trip < 3; trip += 1) search = stringifySearch(parseSearch(search))
	return stateOf(search)
}

test.each([
	"a1b2-c3_d4.e5~",
	"12345678901234567890",
	"123",
	"0123",
	"1.0",
	"1e5",
	"-0",
	"true",
	"null",
	'{"a": 1}',
	'{"a":1}',
	'{"a":1,"a":2}',
	'"quoted"',
	'"123"',
	'"true"',
	"[1, 2]",
	"[1,2]",
	'["a"]',
	"[]",
	"a+b/c==",
	"spaces and & = ? # %25",
	"é✓",
])("an app's state comes back exactly as it was sent: %s", (value) => {
	expect(throughTheRouter(value)).toBe(value)
})

test("the app's own values still read as what they are", () => {
	expect(parseSearch('?servings=4&tags=["quick","vegan"]&q=pasta&on=true')).toEqual({
		servings: 4,
		tags: ["quick", "vegan"],
		q: "pasta",
		on: true,
	})
	expect(parseSearch(stringifySearch({ q: "123", tags: ["a b"] }))).toEqual({
		q: "123",
		tags: ["a b"],
	})
})

test("a value given twice is never taken for one of the two", () => {
	expect(stateOf("?state=a&state=b")).toBe('["a","b"]')
	expect(stateOf("?")).toBeUndefined()
})
