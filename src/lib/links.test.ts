import { describe, expect, test } from "vitest"
import { linksIn, withSites } from "./links"

describe("links in plain text", () => {
	test("an address is the site's name, and goes where it went; the sentence keeps its full stop", () => {
		const text = "Fold as shown (https://www.example.com/fold?utm_source=mail). Then rest."
		expect(linksIn(text)).toEqual([
			{ text: "Fold as shown (" },
			{ href: "https://www.example.com/fold?utm_source=mail", site: "example.com" },
			{ text: "). Then rest." },
		])
		expect(withSites(text)).toBe("Fold as shown (example.com). Then rest.")
	})

	test("a bracket of its own belongs to the address; a quote or dots after it don't", () => {
		expect(linksIn("(see https://example.org/wiki/Bread_(food))")[1]).toEqual({
			href: "https://example.org/wiki/Bread_(food)",
			site: "example.org",
		})
		expect(withSites("“https://example.com/a”, https://example.com/b…")).toBe(
			"“example.com”, example.com…",
		)
	})

	test("words without an address stay as they are", () => {
		expect(linksIn("Bake at 180 °C.")).toEqual([{ text: "Bake at 180 °C." }])
		expect(linksIn("")).toEqual([])
	})

	test.each([
		"javascript:alert(1)",
		"ftp://example.com/a",
		"https://",
		"https://www./a",
		"https://(x)",
		"https://good.example@bad.example/a",
		"https://xn--pple-43d.com/a",
	])("%s is no link", (text) => {
		expect(linksIn(text).every((part) => "text" in part)).toBe(true)
		expect(withSites(text)).toBe(text)
	})
})
