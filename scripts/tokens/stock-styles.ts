// Rules behind no-stock-styles.test.ts. Pure over { path, text } so the test can feed literals.
import type { SourceFile, Violation } from "../lib/repo.ts"

/** Files allowed to hold raw colour values, each for a reason. */
const RAW_COLOUR_ALLOWED: Array<[RegExp, string]> = [
	[/^src\/design-system\/tokens\/tokens\.gen\.(css|ts)$/, "generated from the native snapshot"],
	[/^src\/design-system\/tokens\/web-(extras|scale)\.ts$/, "the web-only token source"],
	[/^src\/design-system\/tokens\/color\.ts$/, "colour arithmetic"],
	[
		/^src\/design-system\/art\/[\w-]+\.art\.ts$/,
		"owner-made art with its own inks (doodles, tally)",
	],
	[/\.(test|browser\.test)\.tsx?$/, "tests assert computed colours"],
	[
		/^index\.html$/,
		"theme-color metas are read before any CSS; scripts/pwa/pwa.test.ts pins them to the tokens",
	],
]

const RULES: Array<{ rule: string; pattern: RegExp; message: string; rawColour?: boolean }> = [
	{ rule: "oklch", pattern: /\boklch\(/i, message: "stock shadcn oklch values; use a Buna token" },
	{
		rule: "dark-class",
		pattern: /(^|[\s,{>~+(])\.dark\b/m,
		message: "themes flip through tokens and [data-theme], never a .dark class",
	},
	{
		rule: "dark-variant",
		pattern: /@custom-variant\s+dark|(^|[\s"'`])dark:[a-z[]/m,
		message: "no dark: variant; tokens flip by themselves",
	},
	{ rule: "lucide", pattern: /lucide/i, message: "Buna uses Phosphor through <Icon>" },
	{
		rule: "palette-class",
		pattern:
			/\b(bg|text|border|ring|outline|fill|stroke|from|to|via|divide|decoration|shadow|caret|accent)-(white|black|(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|taupe)-\d{2,3})\b/,
		message: "Tailwind palette colour; use a semantic token class",
	},
	{
		rule: "shadcn-colour-class",
		pattern:
			/\b(bg|text|border|ring|outline|fill|stroke|divide|decoration|placeholder|caret|from|to)-(primary|primary-foreground|secondary|secondary-foreground|accent|accent-foreground|muted-foreground|popover|popover-foreground|card-foreground|destructive|destructive-foreground|foreground|input|ring|sidebar[\w-]*|chart-\d)\b/,
		message: "stock shadcn colour name; use the Buna role (bg-card, text-label-secondary, …)",
	},
	{
		rule: "arbitrary-colour",
		pattern: /-\[(#|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|color:)/i,
		message: "arbitrary colour class; use a token",
	},
	{
		rule: "hex-literal",
		pattern: /(^|[\s"'`(:,=])#[0-9a-f]{3}([0-9a-f]{3})?([0-9a-f]{2})?\b/im,
		message: "raw hex colour; use a token",
		rawColour: true,
	},
	{
		rule: "colour-function",
		pattern: /\b(rgba?|hsla?|hwb|lab|lch|oklab)\(/i,
		message: "raw colour function; use a token",
		rawColour: true,
	},
]

function stripComments(text: string, path: string): string {
	const noBlock = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
	if (path.endsWith(".css")) return noBlock
	return noBlock.replace(
		/(^|[^:"'`\\])\/\/[^\n]*/g,
		(m, lead) => lead + " ".repeat(m.length - lead.length),
	)
}

export function findStockStyles(files: SourceFile[]): Violation[] {
	const violations: Violation[] = []
	for (const { path, text } of files) {
		const rawAllowed = RAW_COLOUR_ALLOWED.some(([p]) => p.test(path))
		const generatedTokens = /^src\/design-system\/tokens\/tokens\.gen\.(css|ts)$/.test(path)
		const body = stripComments(text, path)
		for (const r of RULES) {
			if (r.rawColour && rawAllowed) continue
			if (generatedTokens) continue
			const m = body.match(r.pattern)
			if (m && m.index !== undefined)
				violations.push({
					file: path,
					line: body.slice(0, m.index).split("\n").length,
					rule: r.rule,
					message: `${r.message} (${m[0].trim()})`,
				})
		}
	}
	return violations
}
