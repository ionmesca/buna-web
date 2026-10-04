/**
 * Settings and self-host setup: members and invites, connected apps, the account, and (for the
 * instance owner of a self-hosted Buna) setup, keys and email status.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Settings is a lazy room: this file and actions/ hold metadata only, so the catalogue can load
 * them up front; reads, handlers and screens load with the room (scripts/check-dist.ts).
 * Owner: S10. Words: CONTEXT.md.
 */
import {
	acceptInviteOffer,
	createToken,
	deleteAccount,
	exportData,
	inviteMember,
	leaveHousehold,
	removeMember,
	revokeInvite,
	revokeToken,
	transferOwnership,
} from "./actions"

export type { ConfirmCopy } from "./actions/confirm-copy"

/** Every Settings action, for the catalogue (src/app/catalog.ts). */
export const settingsActions = [
	inviteMember,
	revokeInvite,
	acceptInviteOffer,
	transferOwnership,
	removeMember,
	leaveHousehold,
	createToken,
	revokeToken,
	exportData,
	deleteAccount,
] as const
