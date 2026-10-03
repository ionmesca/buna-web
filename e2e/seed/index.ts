/**
 * The seeded lane's data: the fictional household "Ana's Kitchen" (Ana, Chris, Mia). Global setup
 * runs this once per full run, on a freshly reset local backend, signed in as the owner it just
 * claimed. B1 owns this runner and the household identity; each package adds its own part as
 * `e2e/seed/<domain>.ts` exporting `seeder` (public functions only, through `ctx.session`).
 *
 * Rules for a seeder: idempotent-safe on a fresh instance, deterministic (dates relative to
 * `ctx.today`, never wall-clock times in names), fictional data only, no model calls (the fake model
 * answers, but seeds should not depend on it). Specs never depend on each other's writes: a spec
 * creates what it changes with a unique suffix.
 */
import { readdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import type { Session } from "../support/backend.ts"
import { utcDate } from "../support/backend.ts"

export type SeedContext = {
	session: Session
	/** UTC today, YYYY-MM-DD (the date the run started). */
	today: string
	/** UTC date `offset` days from `today`. */
	date: (offset: number) => string
	log: (message: string) => void
}

export type Seeder = {
	/** Shown in the setup log. */
	name: string
	/** Lower runs first; recipes (library) before plan and shopping. Default 50. */
	order?: number
	seed: (ctx: SeedContext) => Promise<void>
}

export const HOUSEHOLD = {
	name: "Ana's Kitchen",
	members: [
		{ name: "Ana", role: "adult" },
		{ name: "Chris", role: "adult" },
		{ name: "Mia", role: "kid", birthYear: new Date().getUTCFullYear() - 8 },
	],
	defaultServings: 3,
} as const

const seedDir = dirname(fileURLToPath(import.meta.url))

async function discoverSeeders(): Promise<Seeder[]> {
	const files = readdirSync(seedDir)
		.filter((file) => file.endsWith(".ts") && file !== "index.ts" && !file.endsWith(".test.ts"))
		.sort()
	const seeders: Seeder[] = []
	for (const file of files) {
		const module = (await import(pathToFileURL(join(seedDir, file)).href)) as { seeder?: Seeder }
		if (!module.seeder) throw new Error(`e2e/seed/${file} exports no \`seeder\``)
		seeders.push(module.seeder)
	}
	return seeders.sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.name.localeCompare(b.name))
}

export async function runSeed(session: Session): Promise<string[]> {
	const today = utcDate(0)
	const ran: string[] = []
	const ctx: SeedContext = {
		session,
		today,
		date: (offset) => utcDate(offset),
		log: (message) => console.log(`seed: ${message}`),
	}
	await session.mutation("households:upsertHousehold", {
		name: HOUSEHOLD.name,
		members: HOUSEHOLD.members,
		defaultServings: HOUSEHOLD.defaultServings,
		actor: "e2e-seed",
	})
	ctx.log(`household "${HOUSEHOLD.name}"`)
	for (const seeder of await discoverSeeders()) {
		await seeder.seed(ctx)
		ran.push(seeder.name)
		ctx.log(`${seeder.name} done`)
	}
	return ran
}
