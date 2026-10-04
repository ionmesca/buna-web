// What a confirm dialog says for each Settings action that asks first (native HouseholdScreen,
// AccountScreen and ConnectedAppsScreen copy). The runner's confirm host reads `confirmCopy` off
// the action; names come from what the Settings screen publishes into screen context, so the
// question names the person ("Remove Chris?") without the input carrying display text.
// See docs/decisions/2026-10-04-s10-confirm-copy.md. Lives under actions/ so it may ship in the first chunk with the metadata (check-dist).
import type { ActionDef } from "@/actions"
import type { Json, ScreenContextReader } from "@/context"

export interface ConfirmCopy {
	/** A question, no terminal period. */
	title: string
	description: string
	confirmLabel: string
	tone: "destructive" | "affirmative"
}

export type ConfirmCopyFn = (
	input: Record<string, unknown>,
	screen: ScreenContextReader,
) => ConfirmCopy

/** The screen-context key the Settings household page publishes under. */
export const SETTINGS_CONTEXT_KEY = "settings"

interface Published {
	household?: { name?: string; members?: Array<{ userId: string; name: string }> }
	tokens?: Array<{ tokenId: string; label: string }>
}

const published = (screen: ScreenContextReader): Published => {
	const value: Json | undefined = screen.read().data[SETTINGS_CONTEXT_KEY]
	return value && typeof value === "object" && !Array.isArray(value) ? (value as Published) : {}
}

export const memberName = (screen: ScreenContextReader, userId: unknown, fallback: string) =>
	published(screen).household?.members?.find((member) => member.userId === userId)?.name ?? fallback

export const householdName = (screen: ScreenContextReader) =>
	published(screen).household?.name ?? "this household"

export const tokenLabel = (screen: ScreenContextReader, tokenId: unknown) =>
	published(screen).tokens?.find((token) => token.tokenId === tokenId)?.label ?? "this token"

/** Attaches dialog copy to an action (a field the action layer does not declare yet; see decision). */
export function withConfirmCopy<D extends ActionDef>(def: D, confirmCopy: ConfirmCopyFn) {
	return Object.assign(def, { confirmCopy })
}
