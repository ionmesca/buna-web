// The browser chrome follows the theme a person picks, not only the system's: a forced theme
// points both of index.html's theme-color metas at its ground; System restores them.
import "./styles/app.css"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { applyTheme } from "./theme"

const tints = () =>
	[...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map(
		(meta) => `${meta.media} ${meta.content}`,
	)

describe("applyTheme and the theme-color metas", () => {
	beforeEach(() => {
		// What index.html ships.
		for (const [scheme, content] of [
			["light", "#FAF7F2"],
			["dark", "#1A1714"],
		]) {
			const meta = document.createElement("meta")
			meta.name = "theme-color"
			meta.media = `(prefers-color-scheme: ${scheme})`
			meta.content = content as string
			document.head.append(meta)
		}
	})
	afterEach(() => {
		applyTheme("system")
		for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.remove()
	})

	it("tints the chrome with the forced theme's ground in either system scheme", () => {
		applyTheme("dark")
		expect(tints()).toEqual([
			"(prefers-color-scheme: light) #1A1714",
			"(prefers-color-scheme: dark) #1A1714",
		])
		applyTheme("light")
		expect(tints()).toEqual([
			"(prefers-color-scheme: light) #FAF7F2",
			"(prefers-color-scheme: dark) #FAF7F2",
		])
	})

	it("hands the chrome back to the system scheme", () => {
		applyTheme("dark")
		applyTheme("system")
		expect(tints()).toEqual([
			"(prefers-color-scheme: light) #FAF7F2",
			"(prefers-color-scheme: dark) #1A1714",
		])
	})
})
