// The small Markdown that Buna's replies use (pure): paragraphs, line breaks, bullet and numbered
// lists, **bold**, *italic*, `code`, [links](…) and bare https links. Nothing else is syntax: raw
// HTML, images and tables stay the text they are. The output is data, never HTML, so a reply cannot
// inject markup; every link's target is decided later by backend/links.ts. A linear scanner with a
// nesting cap, so hostile input (thousands of asterisks, megabytes of text) stays linear.

export type Inline =
	| { kind: "text"; text: string }
	| { kind: "strong"; children: Inline[] }
	| { kind: "em"; children: Inline[] }
	| { kind: "code"; text: string }
	| { kind: "link"; text: string; href: string }
	| { kind: "break" }

export type Block =
	| { kind: "paragraph"; children: Inline[] }
	| { kind: "list"; ordered: boolean; items: Inline[][] }

/** Replies are capped well above any real answer; past this the rest is dropped, not parsed. */
export const MARKDOWN_LIMIT = 20_000
const MAX_DEPTH = 3
/** How far a delimiter looks for its partner: keeps hostile runs of `[`, `*` or `` ` `` linear. */
const REACH = 600
const BULLET = /^\s{0,3}[-*•]\s+/
const NUMBER = /^\s{0,3}\d{1,3}[.)]\s+/
const BARE_URL = /^https?:\/\/[^\s<>()[\]]+[^\s<>()[\].,;:!?'"]/

function pushText(out: Inline[], text: string) {
	if (!text) return
	const last = out.at(-1)
	if (last?.kind === "text") last.text += text
	else out.push({ kind: "text", text })
}

/** The closing delimiter for an emphasis run, on the same line and not directly after a space. */
function closing(source: string, from: number, marker: string): number {
	const found = source.slice(from, from + REACH).indexOf(marker)
	const end = found < 0 ? -1 : from + found
	if (end <= from) return -1
	if (/\s/.test(source[end - 1] ?? "")) return -1
	return end
}

function linkAt(source: string, at: number): { text: string; href: string; end: number } | null {
	const near = source.slice(at, at + REACH)
	const close = near.indexOf("](")
	if (close < 1) return null
	const end = near.indexOf(")", close + 2)
	if (end < 0) return null
	const text = near.slice(1, close)
	const href = near.slice(close + 2, end).trim()
	if (!text || !href || /[\s[]/.test(href) || text.includes("\n")) return null
	return { text, href, end: at + end + 1 }
}

export function parseInline(source: string, depth = 0): Inline[] {
	const out: Inline[] = []
	let i = 0
	while (i < source.length) {
		const ch = source[i] as string
		if (ch === "\n") {
			out.push({ kind: "break" })
			i += 1
			continue
		}
		if (ch === "`") {
			const found = source.slice(i + 1, i + 1 + REACH).indexOf("`")
			const end = found < 0 ? -1 : i + 1 + found
			if (end > i + 1) {
				out.push({ kind: "code", text: source.slice(i + 1, end) })
				i = end + 1
				continue
			}
		}
		if (ch === "[") {
			const link = linkAt(source, i)
			if (link) {
				out.push({ kind: "link", text: link.text, href: link.href })
				i = link.end
				continue
			}
		}
		if (ch === "h" && (source.startsWith("http://", i) || source.startsWith("https://", i))) {
			const match = BARE_URL.exec(source.slice(i, i + 2048))
			if (match) {
				out.push({ kind: "link", text: match[0], href: match[0] })
				i += match[0].length
				continue
			}
		}
		const strong = source.startsWith("**", i) || source.startsWith("__", i)
		if (strong && depth < MAX_DEPTH && !/\s/.test(source[i + 2] ?? " ")) {
			const marker = source.slice(i, i + 2)
			const end = closing(source, i + 2, marker)
			if (end > 0 && !source.slice(i + 2, end).includes("\n")) {
				out.push({ kind: "strong", children: parseInline(source.slice(i + 2, end), depth + 1) })
				i = end + 2
				continue
			}
		}
		if ((ch === "*" || ch === "_") && depth < MAX_DEPTH && !/\s/.test(source[i + 1] ?? " ")) {
			const wordInside = ch === "_" && /\w/.test(source[i - 1] ?? "")
			const end = wordInside ? -1 : closing(source, i + 1, ch)
			if (end > 0 && !source.slice(i + 1, end).includes("\n")) {
				out.push({ kind: "em", children: parseInline(source.slice(i + 1, end), depth + 1) })
				i = end + 1
				continue
			}
		}
		pushText(out, ch)
		i += 1
	}
	return out
}

function listKind(line: string): "bullet" | "number" | null {
	if (BULLET.test(line)) return "bullet"
	if (NUMBER.test(line)) return "number"
	return null
}

/** Splits a reply into blocks: blank lines end a block, a run of list lines is one list. */
export function parseMarkdown(text: string): Block[] {
	const lines = text.slice(0, MARKDOWN_LIMIT).replace(/\r\n?/g, "\n").split("\n")
	const blocks: Block[] = []
	let paragraph: string[] = []
	const flush = () => {
		const body = paragraph.join("\n").trim()
		if (body) blocks.push({ kind: "paragraph", children: parseInline(body) })
		paragraph = []
	}
	let index = 0
	while (index < lines.length) {
		const line = lines[index] as string
		const kind = listKind(line)
		if (!kind) {
			if (line.trim() === "") flush()
			else paragraph.push(line.replace(/^#{1,6}\s+/, ""))
			index += 1
			continue
		}
		flush()
		const items: Inline[][] = []
		while (index < lines.length && listKind(lines[index] as string) === kind) {
			const item = (lines[index] as string).replace(kind === "bullet" ? BULLET : NUMBER, "")
			items.push(parseInline(item.trim()))
			index += 1
		}
		blocks.push({ kind: "list", ordered: kind === "number", items })
	}
	flush()
	return blocks
}

/** The reply as plain words, for a screen reader's "Buna, …" and for previews. */
export function plainText(text: string): string {
	const walk = (nodes: Inline[]): string =>
		nodes
			.map((node) => {
				if (node.kind === "text" || node.kind === "code") return node.text
				if (node.kind === "link") return node.text
				if (node.kind === "break") return " "
				return walk(node.children)
			})
			.join("")
	return parseMarkdown(text)
		.map((block) =>
			block.kind === "paragraph" ? walk(block.children) : block.items.map(walk).join(". "),
		)
		.join(" ")
		.replace(/\s+/g, " ")
		.trim()
}
