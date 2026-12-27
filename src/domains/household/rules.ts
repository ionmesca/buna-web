// Household rules (pure: no React, no backend). The instance owner's setup checklist follows the
// web prototype (selfhost.js setupItems), with booleans from `selfHost:setupStatus` only (ADR 0011).

/** `selfHost:setupStatus` for the instance owner: booleans only, never a key or a prefix. */
export interface SetupStatus {
	agentKeySet: boolean
	voiceKeySet: boolean
	emailKeySet: boolean
	webSearchKeySet: boolean
	invitesSent: boolean
	/** The owner's own agent has used a key (only a Buna without the assistant says so). */
	ownAgentConnected?: boolean
}

export type SetupItemId = "own" | "agent" | "voice" | "email" | "connect" | "invite"

export interface SetupItem {
	id: SetupItemId
	done: boolean
	/** Shown as a small tag while the row is not done. */
	tag?: "Recommended" | "Optional"
	/** Its detail names what this install lacks (keys and email, without the assistant). */
	noDetail?: true
}

export interface SetupOptions {
	/** The owner chose "Skip" on the email row on this device (invites stay links). */
	emailSkipped?: boolean
	/** The install has the assistant. Without it there are no keys or email to set: owning,
	 *  connecting your own agent and inviting are the whole setup. Left out, it counts as there. */
	assistant?: boolean
}

/** The five rows of "Set up this Buna" (three without the assistant), in order. Web search is optional and lives under keys. */
export function setupChecklist(status: SetupStatus, options: SetupOptions = {}): SetupItem[] {
	const own: SetupItem = { id: "own", done: true }
	const invite: SetupItem = { id: "invite", done: status.invitesSent }
	if (options.assistant === false)
		return [
			{ ...own, noDetail: true },
			{ id: "connect", done: status.ownAgentConnected === true, tag: "Optional" },
			invite,
		]
	return [
		own,
		{ id: "agent", done: status.agentKeySet, tag: "Recommended" },
		{ id: "voice", done: status.voiceKeySet },
		{ id: "email", done: status.emailKeySet || options.emailSkipped === true, tag: "Optional" },
		invite,
	]
}

/** Whether the setup pill and card can go: every row is done. */
export function setupDone(status: SetupStatus, options: SetupOptions = {}): boolean {
	return setupChecklist(status, options).every((item) => item.done)
}
