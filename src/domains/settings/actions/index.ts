// Settings actions (metadata; handlers load on first use). Members and invites, connected-app
// tokens, and the account. None has an MCP tool of the same job, so each takes a web verb_noun.
// Anything that hands out access or touches the account is kept from browser agents (`agent: false`).
// Writes that announce their result without an Undo use `confirm: "undo"` with no run id: the
// action layer shows the summary line and no button (docs/decisions/2026-10-04-s10-confirm-copy.md).
import { defineAction } from "@/actions"
import {
	householdName,
	memberName,
	showingSection,
	tokenLabel,
	tokenWhich,
	withConfirmCopy,
} from "./confirm-copy"
import {
	createTokenInput,
	deleteAccountInput,
	householdInput,
	inviteTokenInput,
	leaveInput,
	memberInput,
	noInput,
	openSectionInput,
	preparedInviteInput,
	revokeTokenInput,
} from "./inputs"

export const inviteMember = defineAction({
	name: "invite_member",
	title: "Create an invite link",
	description:
		"Use when an owner wants someone to join this household. Makes a link that works for 7 days; whoever opens it joins as a member. Returns the link to share.",
	phase: "orient",
	input: noInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "none",
	agent: false,
	// The new link is shown and copied from Household's invite list, so it runs where that list is.
	available: ({ screen }) => showingSection(screen, "household"),
	load: () => import("../handlers/invite-member"),
})

export const confirmPreparedInvite = defineAction({
	name: "confirm_prepared_invite",
	title: "Create a prepared invite's link",
	description:
		"Use when an owner confirms an invite their agent got ready. Makes a link that works for 7 days; whoever opens it joins as a member. Returns the link to share.",
	phase: "orient",
	input: preparedInviteInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "none",
	// The person's own tap: an agent never makes the link it asked for.
	agent: false,
	available: ({ screen }) => showingSection(screen, "household"),
	load: () => import("../handlers/confirm-prepared-invite"),
})

export const dismissPreparedInvite = defineAction({
	name: "dismiss_prepared_invite",
	title: "Dismiss a prepared invite",
	description: "Use when an owner does not want an invite an agent got ready.",
	phase: "orient",
	input: preparedInviteInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("../handlers/dismiss-prepared-invite"),
})

export const revokeInvite = defineAction({
	name: "revoke_invite",
	title: "Revoke an invite link",
	description:
		"Use when an owner wants a pending invite link to stop working before anyone uses it.",
	phase: "orient",
	input: inviteTokenInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	load: () => import("../handlers/revoke-invite"),
})

export const resetShoppingLink = withConfirmCopy(
	defineAction({
		name: "reset_shopping_link",
		title: "Reset the shopping list link",
		description:
			"Use when an owner wants the shopping list's shared link to stop working for whoever has it.",
		phase: "orient",
		input: householdInput,
		effect: "write",
		risk: "consequential-write",
		confirm: "dialog",
		idempotent: "none",
		agent: false,
		load: () => import("../handlers/reset-shopping-link"),
	}),
	() => ({
		title: "Reset the shopping list link?",
		description: "The old link stops working for everyone who has it.",
		confirmLabel: "Reset link",
		tone: "destructive",
	}),
)

export const acceptInviteOffer = defineAction({
	name: "accept_invite_offer",
	title: "Join a household you were invited to",
	description:
		"Use when the person accepts an invite waiting for them (an invite addressed to their email). They become a member, and it becomes their household in this app.",
	phase: "orient",
	input: inviteTokenInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "natural",
	agent: false,
	load: () => import("../handlers/accept-invite-offer"),
})

export const transferOwnership = withConfirmCopy(
	defineAction({
		name: "transfer_ownership",
		title: "Make a member an owner",
		description:
			"Use when an owner wants another member to manage members, invites and the household alongside them. The person asking stays an owner.",
		phase: "orient",
		input: memberInput,
		effect: "write",
		risk: "consequential-write",
		confirm: "dialog",
		idempotent: "natural",
		agent: false,
		load: () => import("../handlers/transfer-ownership"),
	}),
	(input, screen) => ({
		title: `Make ${memberName(screen, input.userId, "this member")} an owner?`,
		description: "They can manage members, invites, and the household alongside you.",
		confirmLabel: "Make owner",
		tone: "affirmative",
	}),
)

export const removeMember = withConfirmCopy(
	defineAction({
		name: "remove_member",
		title: "Remove a member",
		description:
			"Use when an owner wants someone out of this household. They lose access at once; this cannot be undone.",
		phase: "orient",
		input: memberInput,
		effect: "write",
		risk: "destructive-write",
		confirm: "dialog",
		idempotent: "none",
		agent: false,
		load: () => import("../handlers/remove-member"),
	}),
	(input, screen) => ({
		title: `Remove ${memberName(screen, input.userId, "this member")}?`,
		description: "They lose access to this household. This can't be undone.",
		confirmLabel: "Remove from household",
		tone: "destructive",
	}),
)

export const leaveHousehold = withConfirmCopy(
	defineAction({
		name: "leave_household",
		title: "Leave the household",
		description:
			"Use when the person wants to leave their current household. Everything they added stays with it. A sole owner makes someone else an owner first.",
		phase: "orient",
		input: leaveInput,
		effect: "write",
		risk: "destructive-write",
		confirm: "dialog",
		idempotent: "none",
		agent: false,
		load: () => import("../handlers/leave-household"),
	}),
	(input, screen) => ({
		title: `Leave ${householdName(screen, input.householdId)}?`,
		description: "You lose access to this household, and everything you added stays with it.",
		confirmLabel: "Leave household",
		tone: "destructive",
	}),
)

export const createToken = defineAction({
	name: "create_token",
	title: "Create an access token",
	description:
		"Use when the person connects an app or assistant by hand. Makes a token for the household it names; it is shown once, so copy it right away.",
	phase: "orient",
	input: createTokenInput,
	effect: "write",
	risk: "consequential-write",
	confirm: "undo",
	idempotent: "none",
	agent: false,
	load: () => import("../handlers/create-token"),
})

export const revokeToken = withConfirmCopy(
	defineAction({
		name: "revoke_token",
		title: "Disconnect an agent",
		description:
			"Use when an app or assistant should lose its access to the household. Anything using the token stops working at once.",
		phase: "orient",
		input: revokeTokenInput,
		effect: "write",
		risk: "destructive-write",
		confirm: "dialog",
		idempotent: "natural",
		agent: false,
		load: () => import("../handlers/revoke-token"),
	}),
	(input, screen) => ({
		title: `Disconnect ${tokenLabel(screen, input.tokenId)}?`,
		description: `${tokenWhich(screen, input.tokenId)}Anything using it stops working at once. This can't be undone.`,
		confirmLabel: "Disconnect",
		tone: "destructive",
	}),
)

export const exportData = defineAction({
	name: "export_data",
	title: "Export my data",
	description:
		"Use when the person wants a copy of their household's data as one JSON file. The file downloads in this browser.",
	phase: "orient",
	input: noInput,
	effect: "read",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("../handlers/export-data"),
})

export const deleteAccount = withConfirmCopy(
	defineAction({
		name: "delete_account",
		title: "Delete account",
		description:
			"Use when the person wants their account and data erased for good. A household they own with other members passes to its longest-standing member.",
		phase: "orient",
		input: deleteAccountInput,
		effect: "write",
		risk: "destructive-write",
		confirm: "dialog",
		idempotent: "none",
		agent: false,
		load: () => import("../handlers/delete-account"),
	}),
	() => ({
		title: "Delete account?",
		description: "This permanently erases your account and all your data and can't be undone.",
		confirmLabel: "Delete account",
		tone: "destructive",
	}),
)

export const setDefaultHousehold = defineAction({
	name: "set_default_household",
	title: "Make a household the default",
	description:
		"Use when the person belongs to more than one household and wants another one to be the one this app opens on, plans for and shops for.",
	phase: "orient",
	input: householdInput,
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: () => import("../handlers/set-default-household"),
})

export const openSettingsSection = defineAction({
	name: "open_settings_section",
	title: "Open a settings section",
	description:
		"Use when the person wants one page of Settings: this device's look, units and shortcuts, their account, household members and invites, the household's plan and what it has left, how they usually cook, the agents they connected, or this Buna's setup, keys and email.",
	phase: "orient",
	input: openSectionInput,
	effect: "navigate",
	risk: "read",
	confirm: "none",
	idempotent: "natural",
	load: () => import("../handlers/open-section"),
})
