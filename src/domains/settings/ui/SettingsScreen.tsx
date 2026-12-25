// Settings (plan 3.4, native SettingsView). Desktop: the section nav on the left, the section on the
// right (General when none is named). Phone: the grouped list at /settings, each section its own
// page. This Buna (Setup, AI and keys, Email) exists only for the owner of a self-hosted Buna; a deep
// link from anyone else says so instead of showing it. Loaded lazily with the Settings room.
import { type ReactNode, useMemo } from "react"
import { useAssistant } from "@/backend"
import { useScreenContext } from "@/context"
import { EmptyState } from "@/design-system/components/EmptyState"
import { useHousehold, useInstanceStatus, useSetupProgress } from "@/domains/household"
import { SETTINGS_CONTEXT_KEY } from "../actions/confirm-copy"
import {
	type DevicePreferences,
	type SettingsSection,
	sectionGroups,
	settingsSectionTitle,
	THIS_BUNA_SECTIONS,
} from "../actions/sections"
import { usePlan, useTokens } from "../data"
import type { Limit } from "../limits"
import type { CheckoutOutcome } from "../plan"
import { AccountSection } from "./AccountSection"
import { ConnectedAppsSection } from "./ConnectedAppsSection"
import { DeleteAccount } from "./DeleteAccount"
import { GeneralSection } from "./GeneralSection"
import { HouseholdSection } from "./HouseholdSection"
import { KeyboardSection } from "./KeyboardSection"
import { PlanSection } from "./PlanSection"
import { PreferencesSection } from "./PreferencesSection"
import { GroupLevel } from "./parts"
import { SettingsNav, SettingsRoot } from "./SettingsNav"
import { EmailSection, KeysSection, SetupSection } from "./ThisBunaSections"

export interface SettingsScreenProps {
	/** The URL's section; null is /settings. */
	section: SettingsSection | null
	frame: "desktop" | "mobile"
	device: DevicePreferences
	/** Back from the payment provider (/settings/plan?checkout=). */
	checkout?: CheckoutOutcome
	/** Opened from a limit that ran out (/settings/plan?limit=). */
	limit?: Limit
}

/** Sections whose own reads publish richer context (household members, token labels). */
const PUBLISHES_ITSELF: readonly SettingsSection[] = ["household", "connected-apps"]

function SectionContext({ section }: { section: SettingsSection | null }) {
	useScreenContext(SETTINGS_CONTEXT_KEY, "orient", { section: section ?? "root" })
	return null
}

function SectionBody({
	section,
	device,
	checkout,
	limit,
}: {
	section: SettingsSection
	device: DevicePreferences
	checkout?: CheckoutOutcome
	limit?: Limit
}) {
	const bodies: Record<SettingsSection, () => ReactNode> = {
		general: () => <GeneralSection device={device} />,
		keyboard: () => <KeyboardSection device={device} />,
		account: () => <AccountSection />,
		household: () => <HouseholdSection />,
		plan: () => <PlanSection checkout={checkout} limit={limit} />,
		preferences: () => <PreferencesSection />,
		"connected-apps": () => <ConnectedAppsSection />,
		setup: () => <SetupSection />,
		keys: () => <KeysSection />,
		email: () => <EmailSection />,
		"delete-account": () => <DeleteAccount />,
	}
	return <div className="flex flex-col gap-xl">{bodies[section]()}</div>
}

function NotYours() {
	return (
		<EmptyState
			icon="privacy"
			title="Only the owner of this Buna can see this"
			message="Setup, keys and email belong to whoever set this Buna up."
		/>
	)
}

export function SettingsScreen({ section, frame, device, checkout, limit }: SettingsScreenProps) {
	const instance = useInstanceStatus()
	const plan = usePlan()
	const onPlan = plan.status === "ready" && plan.data !== null
	// Without the assistant its sections leave the nav (the route sends their links to Settings).
	const assistant = useAssistant()
	const household = useHousehold()
	const progress = useSetupProgress()
	const thisBuna =
		instance.status === "ready" &&
		instance.data.isInstanceOwner &&
		instance.data.edition === "self_host"
	const desktop = frame === "desktop"
	const home = !desktop && section === null
	const tokens = useTokens(home)
	const groups = useMemo(
		() => sectionGroups({ desktop, thisBuna, assistant, plan: onPlan }),
		[desktop, thisBuna, assistant, onPlan],
	)
	// Plan where nothing is sold (a self-hosted Buna, billing off) is General, as /settings is.
	const unsold = section === "plan" && plan.status === "ready" && !onPlan
	const shown: SettingsSection | null = (unsold ? null : section) ?? (desktop ? "general" : null)
	const gated = shown !== null && THIS_BUNA_SECTIONS.includes(shown) && !thisBuna
	const body =
		shown === null ? null : gated ? (
			instance.status === "loading" ? null : (
				<NotYours />
			)
		) : (
			<SectionBody section={shown} device={device} checkout={checkout} limit={limit} />
		)
	const context =
		shown && PUBLISHES_ITSELF.includes(shown) && !gated ? null : <SectionContext section={shown} />
	if (!desktop)
		return (
			<GroupLevel value={2}>
				<div data-settings={shown ?? "root"}>
					{context}
					{shown === null ? (
						<SettingsRoot
							groups={groups}
							householdName={household.status === "ready" ? (household.data?.name ?? null) : null}
							apps={tokens.status === "ready" ? tokens.data.length : null}
							progress={progress}
						/>
					) : (
						<div className="px-xl pt-sm pb-xxl">{body}</div>
					)}
				</div>
			</GroupLevel>
		)
	return (
		<div data-settings={shown ?? "general"} className="flex items-start gap-xl px-lg">
			{context}
			<aside className="sticky top-(--header-height) w-52 shrink-0 py-xl">
				<SettingsNav
					groups={groups}
					current={shown === "delete-account" ? "account" : (shown ?? "general")}
					progress={progress}
				/>
			</aside>
			<div className="flex min-w-0 max-w-[700px] flex-1 flex-col gap-lg py-xl">
				<h2 className="px-lg text-title text-label-primary">
					{settingsSectionTitle(shown ?? "general")}
				</h2>
				{body}
			</div>
		</div>
	)
}

export default SettingsScreen
