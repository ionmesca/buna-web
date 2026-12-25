#!/usr/bin/env bun
// Maintainers only: rebuilds self-host/catalog/recipes.json from the private catalog's checked
// records, in the format a self-hosted Buna's agents write (self-host/AGENTS-RECIPES.md). Photos stay
// on heybuna.com, which serves every catalog photo.
//
//   bun scripts/build-self-host-catalog.ts --records <buna-catalog checkout>/records
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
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
	ingredients: Array<{ raw: string }>
	steps: Array<{
		text: string
		ingredientIndices?: number[]
		timers?: Array<{ minutes?: number }>
	}>
	tips?: string[]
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

const recipes = readdirSync(dir)
	.filter((name) => name.endsWith(".json"))
	.sort()
	.map((name) => JSON.parse(readFileSync(join(dir, name), "utf8")) as CatalogRecord)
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
			cuisine: record.taxonomy?.cuisine,
			tags: record.taxonomy?.tags ?? [],
			ingredients: record.ingredients.map((item) => item.raw),
			steps: record.steps.map((step) => {
				const minutes = step.timers?.find((timer) => timer.minutes)?.minutes
				const uses = step.ingredientIndices ?? []
				return defined({
					text: step.text,
					uses: uses.length ? uses : undefined,
					minutes,
				})
			}),
			tips: record.tips ?? [],
			source: defined({ url: record.source.url, label: record.source.name }),
			imageUrl: `${PHOTOS}/${record.slug}.webp`,
			nutrition: n
				? defined({ calories: n.kcal, proteinG: n.proteinG, carbsG: n.carbsG, fatG: n.fatG })
				: undefined,
		})
	})

const out = join(repoRoot, "self-host/catalog/recipes.json")
writeFileSync(out, `${JSON.stringify(recipes, null, "\t")}\n`)
console.log(`build-self-host-catalog: ${recipes.length} recipes -> self-host/catalog/recipes.json`)
