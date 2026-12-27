// The keys a person's own agent connects with: made in Settings, shown once, kept as a hash. A key acts
// as the person who made it, for as long as they are in the household and haven't removed it.
import type { FakeDb, FakeDoc } from "../../../src/backend/fake/db"
import { sha256 } from "./hash"

export type KeyAccess = "full" | "readonly"

export interface AgentKey {
	id: string
	userId: string
	/** What the person called it: the name its changes carry in Activity. */
	label: string
	access: KeyAccess
	/** Its last use is long enough ago to write down again. */
	stale: boolean
}

/** How often a key's last use is written down: a chat may call a hundred tools in a row. */
const NOTE_USE_MS = 10 * 60_000

/** A new key: 32 random bytes, so knowing its hash or its first characters is no help. */
export async function newKey(): Promise<{ key: string; hash: string; prefix: string }> {
	const bytes = crypto.getRandomValues(new Uint8Array(32))
	const key = `buna_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`
	return { key, hash: await sha256(key), prefix: key.slice(0, 11) }
}

export const liveKeys = (db: FakeDb): FakeDoc[] =>
	db.all("bearerTokens").filter((row) => row.revokedAt === undefined)

/** The key with this hash; whether its person is still in the household is the caller's to check. */
export function findKey(db: FakeDb, hash: string, now: number): AgentKey | undefined {
	const row = liveKeys(db).find((entry) => entry.tokenHash === hash)
	if (!row) return undefined
	return {
		id: row._id,
		userId: String(row.userId),
		label: String(row.label),
		access: row.tokenClass === "full" ? "full" : "readonly",
		stale: now - Number(row.lastUsedAt ?? 0) > NOTE_USE_MS,
	}
}

export const noteUse = (db: FakeDb, key: AgentKey, now: number) =>
	db.patch(key.id, { lastUsedAt: now })

/** Takes back every key of someone who leaves the household, so coming back doesn't revive them. */
export function revokeKeys(db: FakeDb, userId: string, now: number): void {
	for (const row of liveKeys(db)) if (row.userId === userId) db.patch(row._id, { revokedAt: now })
}
