#!/usr/bin/env bun
// Maintainers only: rebuilds self-host/catalog/about.json, which says of each recipe in recipes.json
// what the public catalog says of it: its meal, diets, allergens and time. A self-hosted Buna uses it
// to find a recipe and to leave out what somebody can't eat (self-host/convex/lib/bunaRecipes.ts).
//
//   bun scripts/build-self-host-about.ts
import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { type About, slugOfPhoto } from "../self-host/convex/lib/catalogAbout.ts"
import { repoRoot } from "./lib/repo.ts"

const INDEX = "https://heybuna.com/catalog/index.json"

interface Listed {
	slug: string
	summary?: string | null
	meal: string
	minutes: number | null
	minutesAtLeast?: number | null
	diets: string[]
	allergens: { contains: string[]; mayContain: string[] }
}

const answer = await fetch(INDEX)
if (!answer.ok) throw new Error(`${INDEX} answered ${answer.status}`)
const { recipes: listed } = (await answer.json()) as { recipes: Listed[] }
const bySlug = new Map(listed.map((entry) => [entry.slug, entry]))

const recipes = JSON.parse(
	readFileSync(join(repoRoot, "self-host/catalog/recipes.json"), "utf8"),
) as Array<{ title: string; imageUrl?: string }>
const lower = (list: string[]) => list.map((word) => word.toLowerCase())

const lines = recipes.map(({ title, imageUrl }) => {
	const slug = slugOfPhoto(imageUrl)
	const entry = slug ? bySlug.get(slug) : undefined
	if (!slug || !entry) throw new Error(`${title} is not in the public catalog.`)
	const about: About = {
		summary: entry.summary ?? undefined,
		meal: entry.meal.toLowerCase(),
		minutes: entry.minutes ?? undefined,
		minutesAtLeast: entry.minutesAtLeast ?? undefined,
		diets: lower(entry.diets),
		contains: lower(entry.allergens.contains),
		mayContain: lower(entry.allergens.mayContain),
	}
	return `${JSON.stringify(slug)}: ${JSON.stringify(about)}`
})
writeFileSync(join(repoRoot, "self-host/catalog/about.json"), `{\n${lines.join(",\n")}\n}\n`)
console.log(`build-self-host-about: ${lines.length} recipes -> self-host/catalog/about.json`)
