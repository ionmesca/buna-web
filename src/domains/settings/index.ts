/**
 * Settings and self-host setup: members and invites, agents, the account, and (for the
 * instance owner of a self-hosted Buna) setup, keys and email status.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Settings is a lazy room: this file and actions/ hold metadata only (and status.ts the
 * signed-in person, for the shell), so the catalogue can load them up front; reads, handlers and screens load with the room (scripts/check-dist.ts).
 * Owner: S10. Words: CONTEXT.md.
 */
import {
	acceptInviteOffer,
	confirmPreparedInvite,
	createToken,
	deleteAccount,
	dismissPreparedInvite,
	exportData,
	inviteMember,
	leaveHousehold,
	openSettingsSection,
	removeMember,
	resetShoppingLink,
	revokeInvite,
	revokeToken,
	setDefaultHousehold,
	transferOwnership,
} from "./actions"
import { acceptSafetySuggestion, dismissSafetySuggestion } from "./actions/safety"
import { withdrawFromPurchase } from "./actions/withdraw"

export type { ConfirmCopy } from "./actions/confirm-copy"
export {
	ASSISTANT_SECTIONS,
	settingsSectionAt,
	settingsSectionBack,
	settingsSectionTitle,
} from "./actions/sections"
export type { OwnAgent } from "./own-agent"
export { useSignedInPerson } from "./status"

/** Reads the person's own agent (own-agent.ts), loaded when Plan ahead asks for it. */
export const loadOwnAgent = () => import("./own-agent")

/** Who lives here, for the foot of the sidebar: loaded once the page is idle. */
export const loadHouseholdFaces = () => import("./ui/HouseholdFaces")

/** One agent's steps to connect by hand, for the first session. */
export { AgentSteps } from "./ui/AgentSteps"

/** The Settings screen, loaded with its routes, which wrap it in the frame. */
export { SettingsScreen } from "./ui/SettingsScreen"

/** Every Settings action, for the catalogue (src/app/catalog.ts). */
export const settingsActions = [
	inviteMember,
	confirmPreparedInvite,
	dismissPreparedInvite,
	revokeInvite,
	resetShoppingLink,
	acceptInviteOffer,
	transferOwnership,
	removeMember,
	leaveHousehold,
	withdrawFromPurchase,
	acceptSafetySuggestion,
	dismissSafetySuggestion,
	createToken,
	revokeToken,
	exportData,
	deleteAccount,
	setDefaultHousehold,
	openSettingsSection,
] as const
