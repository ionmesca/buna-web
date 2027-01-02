// Settings (plan 3.4, native SettingsView): one page at a time. Its menu is the sidebar's on the desktop
// (`Side`, the shell's own place) and the page at /settings on a phone. This Buna (Setup, AI and keys, Email)
// exists only for the owner of a self-hosted Buna; a deep link from anyone else says so instead of showing
// it. Loaded lazily with the Settings room.
import { type ComponentType, type ReactNode, useEffect, useMemo } from "react"
import { useAssistant } from "@/backend"
import { useScreenContext } from "@/context"
import { EmptyState } from "@/design-system/components/EmptyState"
import { useInstanceStatus, useSetupProgress } from "@/domains/household"
import { SETTINGS_CONTEXT_KEY } from "../actions/confirm-copy"
import {
	type DevicePreferences,
	type SettingsSection,
	sectionGroups,
	THIS_BUNA_SECTIONS,
} from "../actions/sections"
import { usePlan, useSafetySuggestions } from "../data"
import type { Limit } from "../limits"
import type { CheckoutOutcome } from "../plan"
import { AccountSection } from "./AccountSection"
import { AgentsSection, type AgentsSectionProps } from "./AgentsSection"
import { DeleteAccount } from "./DeleteAccount"
import { FoodSection } from "./FoodSection"
import { HouseholdSection } from "./HouseholdSection"
import { PlanSection } from "./PlanSection"
import { SettingsNav, SettingsRoot } from "./SettingsNav"
import { EmailSection, KeysSection, SetupSection } from "./ThisBunaSections"
import { YouSection } from "./YouSection"

export interface SettingsScreenProps extends AgentsSectionProps {
	/** The URL's page; null is /settings, which is You on the desktop. */
	section: SettingsSection | null
	frame: "desktop" | "mobile"
	device: DevicePreferences
	/** The shell's sidebar, which holds the menu while Settings is open. */
	Side: ComponentType<{ children(folded: boolean): ReactNode }>
	/** Back from the payment provider (/settings/plan?checkout=). */
	checkout?: CheckoutOutcome
	/** Opened from a limit that ran out (/settings/plan?limit=). */
	limit?: Limit
	/** Nothing is sold here (a self-hosted Buna, billing off): Plan's address leads to Settings. */
	onUnsold(): void
}

/** Pages whose own reads publish richer context (household members, token labels, who is signed in). */
const PUBLISHES_ITSELF: readonly SettingsSection[] = ["household", "agents", "plan"]

function SectionContext({ section }: { section: SettingsSection | null }) {
	useScreenContext(SETTINGS_CONTEXT_KEY, "orient", { section: section ?? "root" })
	return null
}

type BodyProps = Omit<SettingsScreenProps, "section" | "Side" | "onUnsold"> & {
	section: SettingsSection
}

function SectionBody({ section, frame, device, checkout, limit, ...agents }: BodyProps) {
	const bodies: Record<SettingsSection, () => ReactNode> = {
		you: () => <YouSection device={device} desktop={frame === "desktop"} />,
		account: () => <AccountSection />,
		household: () => <HouseholdSection />,
		food: () => <FoodSection />,
		agents: () => <AgentsSection {...agents} />,
		plan: () => <PlanSection checkout={checkout} limit={limit} />,
		setup: () => <SetupSection />,
		keys: () => <KeysSection />,
		email: () => <EmailSection />,
		"delete-account": () => <DeleteAccount />,
	}
	return bodies[section]()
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

/** Who may see which page, and which one is on screen. */
function usePages(section: SettingsSection | null, desktop: boolean) {
	const instance = useInstanceStatus()
	const plan = usePlan()
	const onPlan = plan.status === "ready" && plan.data !== null
	// Without the assistant its pages leave the menu (the route sends their links to Settings).
	const assistant = useAssistant()
	const thisBuna =
		instance.status === "ready" &&
		instance.data.isInstanceOwner &&
		instance.data.edition === "self_host"
	const groups = useMemo(
		() => sectionGroups({ thisBuna, assistant, plan: onPlan }),
		[thisBuna, assistant, onPlan],
	)
	const unsold = section === "plan" && plan.status === "ready" && !onPlan
	const shown: SettingsSection | null = section ?? (desktop ? "you" : null)
	const gated = shown !== null && THIS_BUNA_SECTIONS.includes(shown) && !thisBuna
	return { groups, shown, gated, unsold, asking: instance.status === "loading" }
}

export function SettingsScreen({ section, Side, onUnsold, ...page }: SettingsScreenProps) {
	const desktop = page.frame === "desktop"
	const { groups, shown, gated, unsold, asking } = usePages(section, desktop)
	const progress = useSetupProgress()
	const suggestions = useSafetySuggestions()
	const suggested = suggestions.status === "ready" ? suggestions.data.length : 0
	useEffect(() => {
		if (unsold) onUnsold()
	}, [unsold, onUnsold])
	if (shown === null)
		return (
			<div data-settings="root">
				<SectionContext section={null} />
				<SettingsRoot groups={groups} progress={progress} suggested={suggested} />
			</div>
		)
	return (
		<div
			data-settings={shown}
			className="mx-auto flex w-full max-w-160 flex-col gap-xl px-xl pt-sm pb-xxl desktop:gap-xxl desktop:px-lg desktop:pt-lg"
		>
			{desktop ? (
				<Side>
					{(folded) => (
						<SettingsNav
							groups={groups}
							current={shown}
							progress={progress}
							suggested={suggested}
							folded={folded}
						/>
					)}
				</Side>
			) : null}
			{!gated && PUBLISHES_ITSELF.includes(shown) ? null : <SectionContext section={shown} />}
			{gated ? asking ? null : <NotYours /> : <SectionBody section={shown} {...page} />}
		</div>
	)
}
