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
	section?: string
	/** Plan: the address a withdrawal's confirmation goes to. */
	email?: string
	household?: { id?: string; name?: string; members?: Array<{ userId: string; name: string }> }
	tokens?: Array<{ tokenId: string; label: string; household?: string; prefix?: string }>
}

const published = (screen: ScreenContextReader): Published => {
	const value: Json | undefined = screen.read().data[SETTINGS_CONTEXT_KEY]
	return value && typeof value === "object" && !Array.isArray(value) ? (value as Published) : {}
}

/** Whether the Settings section on screen is `section` (what an action may need in view). */
export const showingSection = (screen: ScreenContextReader, section: string) =>
	published(screen).section === section

export const memberName = (screen: ScreenContextReader, userId: unknown, fallback: string) =>
	published(screen).household?.members?.find((member) => member.userId === userId)?.name ?? fallback

/** The household's name when the screen shows the one asked about; never another's name. */
export const householdName = (screen: ScreenContextReader, householdId: unknown) => {
	const shown = published(screen).household
	return shown?.name && shown.id === householdId ? shown.name : "this household"
}

/** Who a withdrawal is confirmed to, which the person checks before they confirm it. */
export const signedInEmail = (screen: ScreenContextReader) => published(screen).email

const tokenOf = (screen: ScreenContextReader, tokenId: unknown) =>
	published(screen).tokens?.find((token) => token.tokenId === tokenId)

export const tokenLabel = (screen: ScreenContextReader, tokenId: unknown) =>
	tokenOf(screen, tokenId)?.label ?? "this token"

/** "buna_ab12… for Ana's Kitchen. ": which token and whose access, when the screen knows. */
export const tokenWhich = (screen: ScreenContextReader, tokenId: unknown) => {
	const token = tokenOf(screen, tokenId)
	if (!token) return ""
	const { prefix, household } = token
	// The token's own first letters stay as they are, also at the start of the sentence.
	if (prefix) return household ? `${prefix}… for ${household}. ` : `${prefix}…. `
	return household ? `For ${household}. ` : ""
}

/** Attaches dialog copy to an action (a field the action layer does not declare yet; see decision). */
export function withConfirmCopy<D extends ActionDef>(def: D, confirmCopy: ConfirmCopyFn) {
	return Object.assign(def, { confirmCopy })
}
