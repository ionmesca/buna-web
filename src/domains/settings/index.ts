/**
 * Settings and self-host setup: members and invites, connected apps, the account, and (for the
 * instance owner of a self-hosted Buna) setup, keys and email status.
 *
 * This file is the domain interface: other modules import only this file
 * (.dependency-cruiser.cjs), and it holds at most 12 exports (scripts/check-budgets.ts).
 * Settings is a lazy room: this file and actions/ hold metadata only (and status.ts the
 * signed-in person, for the shell), so the catalogue can load them up front; reads, handlers and screens load with the room (scripts/check-dist.ts).
 * Owner: S10. Words: CONTEXT.md.
 */
import { lazy } from "react"
import {
	acceptInviteOffer,
	createToken,
	deleteAccount,
	exportData,
	inviteMember,
	leaveHousehold,
	openSettingsSection,
	removeMember,
	revokeInvite,
	revokeToken,
	setDefaultHousehold,
	transferOwnership,
} from "./actions"

export type { ConfirmCopy } from "./actions/confirm-copy"
export {
	ASSISTANT_SECTIONS,
	type DevicePreferences,
	isSettingsSection,
	type SettingsSection,
	settingsSectionBack,
	settingsSectionTitle,
} from "./actions/sections"
export { useSignedInPerson } from "./status"

/** The Settings screen, loaded with the room on first visit. Route files wrap it in the frame. */
export const SettingsScreen = lazy(() => import("./ui/SettingsScreen"))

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
	setDefaultHousehold,
	openSettingsSection,
] as const
