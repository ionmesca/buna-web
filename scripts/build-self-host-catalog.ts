#!/usr/bin/env bun
// Maintainers only: rebuilds self-host/catalog/recipes.json from the private catalog's checked
// records, in the format a self-hosted Buna's agents write (self-host/AGENTS-RECIPES.md). Photos stay
// on heybuna.com, which serves every catalog photo.
//
//   bun scripts/build-self-host-catalog.ts --records <buna-catalog checkout>/records
//
// Refreshes the recipes already in the file, in its order. The private catalog holds more; to add one,
// name it: --add <slug>,<slug>
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { repoRoot } from "./lib/repo.ts"

const PHOTOS = "https://heybuna.com/catalog/images/1024"

interface CatalogRecord {
	slug: string
	title: string
	summary?: string
	servings?: number
	times?: { prepMinutes?: number; cookMinutes?: number; totalMinutes?: number }
	taxonomy?: { cuisine?: string; tags?: string[] }
	ingredients: Array<{
		raw: string
		name: string
		amount: number | null
		unit: string | null
		prep?: string
		estimated?: boolean
	}>
	steps: Array<{
		text: string
		ingredientIndices?: number[]
		timers?: Array<{ label?: string; minutes?: number }>
		tip?: string
	}>
	/** Some say which step they are about. */
	tips?: Array<string | { text: string; step?: number }>
	source: { url?: string; name?: string }
	nutrition?: {
		perServing?: { kcal?: number; proteinG?: number; carbsG?: number; fatG?: number }
	}
}

const at = process.argv.indexOf("--records")
const dir = at > 0 ? process.argv[at + 1] : undefined
if (!dir) {
	console.error("build-self-host-catalog: say where the records are: --records <dir>")
	process.exit(1)
}

const defined = <T extends object>(value: T) =>
	Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)) as T

const rounded = (value: number | undefined, decimals: number) =>
	value == null ? undefined : Number(value.toFixed(decimals))

/** The checked name, amount and unit beside the line; "piece" is how the records say "just count them". */
const ingredient = (item: CatalogRecord["ingredients"][number]) =>
	defined({
		line: `${item.estimated ? "~" : ""}${item.raw}`,
		name: item.name,
		amount: item.amount ?? undefined,
		unit: item.amount && item.unit !== "piece" ? (item.unit ?? undefined) : undefined,
		notes: item.prep || undefined,
	})

const out = join(repoRoot, "self-host/catalog/recipes.json")
const published = (JSON.parse(readFileSync(out, "utf8")) as Array<{ imageUrl: string }>).map(
	({ imageUrl }) => imageUrl.slice(PHOTOS.length + 1, -".webp".length),
)
const addAt = process.argv.indexOf("--add")
const added = addAt > 0 ? (process.argv[addAt + 1] ?? "").split(",").filter(Boolean) : []

const recipes = [...new Set([...published, ...added])]
	.sort()
	.map((slug) => JSON.parse(readFileSync(join(dir, `${slug}.json`), "utf8")) as CatalogRecord)
	.map((record) => {
		const n = record.nutrition?.perServing
		return defined({
			title: record.title,
			description: record.summary,
			servings: record.servings,
			times: defined({
				prep: record.times?.prepMinutes,
				cook: record.times?.cookMinutes,
				total: record.times?.totalMinutes,
			}),
			cuisine: record.taxonomy?.cuisine?.replace(/\b[a-z]/g, (letter) => letter.toUpperCase()),
			tags: record.taxonomy?.tags ?? [],
			ingredients: record.ingredients.map(ingredient),
			steps: record.steps.map((step) => {
				const timers = (step.timers ?? []).flatMap(({ label, minutes }) =>
					minutes ? [defined({ label, minutes })] : [],
				)
				const uses = step.ingredientIndices ?? []
				return defined({
					text: step.text,
					uses: uses.length ? uses : undefined,
					timers: timers.length ? timers : undefined,
					tip: step.tip || undefined,
				})
			}),
			tips: (record.tips ?? []).map((tip) => (typeof tip === "string" ? tip : tip.text)),
			source: defined({ url: record.source.url, label: record.source.name }),
			imageUrl: `${PHOTOS}/${record.slug}.webp`,
			nutrition: n
				? defined({
						calories: rounded(n.kcal, 0),
						proteinG: rounded(n.proteinG, 1),
						carbsG: rounded(n.carbsG, 1),
						fatG: rounded(n.fatG, 1),
					})
				: undefined,
		})
	})

// One recipe a line: small, and a changed recipe is one changed line.
writeFileSync(out, `[\n${recipes.map((recipe) => JSON.stringify(recipe)).join(",\n")}\n]\n`)
console.log(`build-self-host-catalog: ${recipes.length} recipes -> self-host/catalog/recipes.json`)
