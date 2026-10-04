// Household rules (pure: no React, no backend). The instance owner's setup checklist follows the
// web prototype (selfhost.js setupItems), with booleans from `selfHost:setupStatus` only (ADR 0011).

/** `selfHost:setupStatus` for the instance owner: booleans only, never a key or a prefix. */
export interface SetupStatus {
	agentKeySet: boolean
	voiceKeySet: boolean
	emailKeySet: boolean
	webSearchKeySet: boolean
	invitesSent: boolean
}

export type SetupItemId = "own" | "agent" | "voice" | "email" | "invite"

export interface SetupItem {
	id: SetupItemId
	done: boolean
	/** Shown as a small tag while the row is not done. */
	tag?: "Recommended" | "Optional"
}

export interface SetupOptions {
	/** The owner chose "Skip" on the email row on this device (invites stay links). */
	emailSkipped?: boolean
}

/** The five rows of "Set up this Buna", in order. Web search is optional and lives under keys. */
export function setupChecklist(status: SetupStatus, options: SetupOptions = {}): SetupItem[] {
	return [
		{ id: "own", done: true },
		{ id: "agent", done: status.agentKeySet, tag: "Recommended" },
		{ id: "voice", done: status.voiceKeySet },
		{ id: "email", done: status.emailKeySet || options.emailSkipped === true, tag: "Optional" },
		{ id: "invite", done: status.invitesSent },
	]
}

/** Whether the setup pill and card can go: every row is done. */
export function setupDone(status: SetupStatus, options: SetupOptions = {}): boolean {
	return setupChecklist(status, options).every((item) => item.done)
}
