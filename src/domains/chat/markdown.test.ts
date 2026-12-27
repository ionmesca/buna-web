import { describe, expect, test } from "vitest"
import { closeMarks, MARKDOWN_LIMIT, parseInline, parseMarkdown, plainText } from "./markdown"

describe("the reply's Markdown", () => {
	test("paragraphs, line breaks, emphasis, code and links", () => {
		expect(parseMarkdown("How about **lentil curry**?\nIt's *quick*.\n\nUse `2 cans`.")).toEqual([
			{
				kind: "paragraph",
				children: [
					{ kind: "text", text: "How about " },
					{ kind: "strong", children: [{ kind: "text", text: "lentil curry" }] },
					{ kind: "text", text: "?" },
					{ kind: "break" },
					{ kind: "text", text: "It's " },
					{ kind: "em", children: [{ kind: "text", text: "quick" }] },
					{ kind: "text", text: "." },
				],
			},
			{
				kind: "paragraph",
				children: [
					{ kind: "text", text: "Use " },
					{ kind: "code", text: "2 cans" },
					{ kind: "text", text: "." },
				],
			},
		])
	})

	test("bullet and numbered lists stay lists", () => {
		const blocks = parseMarkdown("Tonight:\n- rice\n- beans\n\n1. Soak\n2. Simmer")
		expect(blocks.map((b) => b.kind)).toEqual(["paragraph", "list", "list"])
		expect(blocks[1]).toMatchObject({
			ordered: false,
			items: [[{ text: "rice" }], [{ text: "beans" }]],
		})
		expect(blocks[2]).toMatchObject({ ordered: true })
	})

	test("a long answer keeps its headings, its count and its nested points", () => {
		const blocks = parseMarkdown(
			"## Friday\n1. Rub the lamb\n\n2. Rest it\n   - an hour\n   - or overnight\n3. Roast",
		)
		expect(blocks).toMatchObject([
			{ kind: "heading", level: 2, children: [{ text: "Friday" }] },
			{ kind: "list", ordered: true, items: [[{ text: "Rub the lamb" }], [{ text: "Rest it" }]] },
			{ kind: "list", ordered: false, nested: true, items: [[{ text: "an hour" }], [{}]] },
			{ kind: "list", ordered: true, start: 3, items: [[{ text: "Roast" }]] },
		])
	})

	test("a heading waits for its words", () => {
		for (const soFar of ["# ", "## ", "Tonight:\n\n##  "])
			expect(parseMarkdown(soFar).filter((block) => block.kind === "heading")).toEqual([])
		expect(parseMarkdown("## F")).toMatchObject([{ kind: "heading", level: 2 }])
	})

	test("links keep their text and target; bare https links are links; trailing punctuation is not", () => {
		expect(parseInline("See [the recipe](https://heybuna.com/recipes/lentil-curry).")).toEqual([
			{ kind: "text", text: "See " },
			{ kind: "link", text: "the recipe", href: "https://heybuna.com/recipes/lentil-curry" },
			{ kind: "text", text: "." },
		])
		expect(parseInline("Open https://example.com/a, then rest")).toEqual([
			{ kind: "text", text: "Open " },
			{ kind: "link", text: "https://example.com/a", href: "https://example.com/a" },
			{ kind: "text", text: ", then rest" },
		])
	})

	test("snake_case and lone markers are text, not emphasis", () => {
		expect(parseInline("use snake_case_names and 2 * 3")).toEqual([
			{ kind: "text", text: "use snake_case_names and 2 * 3" },
		])
	})

	test("plain text reads the words without the marks", () => {
		expect(
			plainText("How about **lentil curry**?\n- [Read it](https://heybuna.com/recipes/x)"),
		).toBe("How about lentil curry? Read it")
	})
})

describe("hostile Markdown", () => {
	test("raw HTML is text, never markup", () => {
		const blocks = parseMarkdown('<script>alert(1)</script><img src=x onerror="alert(1)">')
		expect(blocks).toEqual([
			{
				kind: "paragraph",
				children: [
					{ kind: "text", text: '<script>alert(1)</script><img src=x onerror="alert(1)">' },
				],
			},
		])
	})

	test("script and data targets parse as links whose targets links.ts refuses", () => {
		expect(parseInline("[x](javascript:alert(1))")).toEqual([
			{ kind: "link", text: "x", href: "javascript:alert(1" },
			{ kind: "text", text: ")" },
		])
		expect(parseInline("[x](data:text/html;base64,AAAA)")[0]).toMatchObject({ kind: "link" })
	})

	test("a link target with spaces or brackets is not a link", () => {
		expect(parseInline("[x](a b)")).toEqual([{ kind: "text", text: "[x](a b)" }])
	})

	test("deep nesting stops at three levels and leaves the rest as text", () => {
		const nodes = parseInline("**a *b **c *d* c** b* a**")
		const depth = (list: ReturnType<typeof parseInline>): number =>
			Math.max(0, ...list.map((n) => ("children" in n ? 1 + depth(n.children) : 0)))
		expect(depth(nodes)).toBeLessThanOrEqual(3)
	})

	test("long hostile runs parse quickly and are capped", () => {
		const runs = ["*".repeat(50_000), "[".repeat(50_000), "`a".repeat(25_000), "_x".repeat(25_000)]
		for (const run of runs) {
			const started = performance.now()
			parseMarkdown(run)
			expect(performance.now() - started).toBeLessThan(500)
		}
		const huge = parseMarkdown("word ".repeat(10_000))
		const text = huge[0]?.kind === "paragraph" ? huge[0].children[0] : undefined
		expect(text?.kind === "text" ? text.text.length : 0).toBeLessThanOrEqual(MARKDOWN_LIMIT)
	})
})

test("a reply cut after any word while it is written shows none of its marks", () => {
	const reply =
		"Two ideas:\n\n1. **[Lentil curry](https://heybuna.com/lentil)**, see [the recipe](https://heybuna.com/recipes/lentil-curry)\n2. Miso `salmon fillet` with *very fresh* greens, 2 * 3 pieces\n\n## Next\n\n- Shop on Friday"
	for (const { index: end } of reply.matchAll(/\s|$/g)) {
		const words = plainText(closeMarks(reply.slice(0, end)))
		expect(words, `cut after ${JSON.stringify(reply.slice(0, end).slice(-12))}`).not.toMatch(
			/\*(?! 3|$)|[[\]`#]|https|(^|\s)(-|\d\.)$/,
		)
	}
	expect(closeMarks(reply)).toBe(reply)
	expect(closeMarks("How about **lentil")).toBe("How about **lentil**")
	expect(closeMarks("Use 2*200 g of")).toBe("Use 2*200 g of")
})
