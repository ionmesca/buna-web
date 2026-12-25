// The pack credits a household had when it left for checkout, kept in this tab (sessionStorage,
// guarded: private windows may refuse it). Back from checkout, only more than that means the new
// pack has arrived; without a kept number, any credits do.
import type { PlanStatus } from "@/backend/schemas/billing"

const KEY = "buna.pack-balance"

export function packBalance({ packs }: PlanStatus): number {
	return packs.messages + packs.voice
}

export function keepPackBalance(status: PlanStatus): void {
	try {
		sessionStorage.setItem(KEY, String(packBalance(status)))
	} catch {
		// Nothing kept: the page falls back to any credits.
	}
}

export function keptPackBalance(): number {
	try {
		return Number(sessionStorage.getItem(KEY)) || 0
	} catch {
		return 0
	}
}
