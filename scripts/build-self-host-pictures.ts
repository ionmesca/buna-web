#!/usr/bin/env bun
// Maintainers only: rebuilds self-host/catalog/pictures.json, which names the food each ingredient
// picture on heybuna.com shows, so a self-hosted Buna can find the picture for an ingredient
// (self-host/convex/lib/pictures.ts). The names come from the open Ingredient Atlas
// (github.com/ionmesca/ingredient-atlas) and from the catalog's own checked records.
//
//   bun scripts/build-self-host-pictures.ts --catalog <buna-catalog> --site <buna> --atlas <ingredient-atlas>
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { nameKey } from "../self-host/convex/lib/nameKey.ts"
import { repoRoot } from "./lib/repo.ts"

function folder(flag: string): string {
	const at = process.argv.indexOf(`--${flag}`)
	const dir = at > 0 ? process.argv[at + 1] : undefined
	if (dir) return dir
	console.error(`build-self-host-pictures: say where it is: --${flag} <dir>`)
	process.exit(1)
}
const [catalog, site, atlas] = ["catalog", "site", "atlas"].map(folder)
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"))

/** Where on heybuna.com, and the files served there. */
const PLACES = {
	"catalog/art/food": join(catalog, "site/art/food"),
	"food-squares": join(site, "public/food-squares"),
}
const slugs = Object.fromEntries(
	Object.entries(PLACES).map(([place, dir]) => [
		place,
		readdirSync(dir)
			.filter((file) => file.endsWith(".webp"))
			.map((file) => file.slice(0, -".webp".length))
			.sort(),
	]),
)
const drawn = new Set(Object.values(slugs).flat())

/** Each name's picture. The first to claim a name keeps it, so the surest source goes first. */
const pictureOf = new Map<string, string>()
const claim = (name: string, slug: string) => {
	const key = nameKey(name)
	if (key && drawn.has(slug) && !pictureOf.has(key)) pictureOf.set(key, slug)
}

// In a recipe "coriander" is the leaves; the picture of that name shows the seeds.
claim("coriander", "cilantro")
// The picture's own name.
for (const slug of drawn) claim(slug, slug)

// What a checked recipe calls the food; where two recipes disagree, the more common picture.
const votes = new Map<string, Map<string, number>>()
for (const file of readdirSync(join(catalog, "records")).filter((name) => name.endsWith(".json")))
	for (const { name, atlasSlug } of json(join(catalog, "records", file)).ingredients) {
		if (!atlasSlug) continue
		const count = votes.get(name) ?? new Map<string, number>()
		votes.set(name, count.set(atlasSlug, (count.get(atlasSlug) ?? 0) + 1))
	}
for (const [name, count] of votes)
	claim(name, [...count].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0])

// What the atlas calls it.
type Food = { displayName: string; aliases?: string[] }
const foods = Object.entries(
	json(join(atlas, "data/manifest.compact.json")).recordsBySlug as Record<string, Food>,
)
for (const [slug, food] of foods) claim(food.displayName, slug)
for (const [slug, food] of foods) for (const alias of food.aliases ?? []) claim(alias, slug)

const namesOf = new Map<string, string[]>()
for (const [name, slug] of pictureOf)
	if (name !== nameKey(slug)) namesOf.set(slug, [...(namesOf.get(slug) ?? []), name])

// One picture a line: a changed food is one changed line.
const places = Object.entries(slugs).map(([place, list]) => {
	const lines = list.map(
		(slug) => `${JSON.stringify(slug)}:${JSON.stringify((namesOf.get(slug) ?? []).sort())}`,
	)
	return `${JSON.stringify(place)}:{\n${lines.join(",\n")}\n}`
})
writeFileSync(join(repoRoot, "self-host/catalog/pictures.json"), `{\n${places.join(",\n")}\n}\n`)
console.log(`build-self-host-pictures: ${drawn.size} pictures, ${pictureOf.size} names`)
