import { createFileRoute, redirect } from "@tanstack/react-router"
import { z } from "zod/mini"
import {
	ASSISTANT_SECTIONS,
	isSettingsSection,
	movedSection,
	settingsSectionBack,
	settingsSectionTitle,
} from "@/domains/settings"
import { useFrame } from "@/shell/frame"
import { WithAssistant } from "@/shell/WithAssistant"
import { SettingsPage } from "./-settings-page"

// /settings/$section (S10): one page of Settings. An address a page had before leads to where it is now, an
// unknown one to /settings. ?checkout= is where the payment provider sends a buyer back to Plan and payment;
// ?limit= is that page opened from a limit that ran out; ?connect= is "Connect an agent" open on its list
// (`new`) or on one agent's steps.
function Section() {
	const { section } = Route.useParams()
	const phone = useFrame() === "mobile"
	const search = Route.useSearch()
	if (!isSettingsSection(section)) return null
	const page = (
		<SettingsPage
			{...search}
			section={section}
			title={settingsSectionTitle(section)}
			back={settingsSectionBack(section, { phone })}
		/>
	)
	// The assistant's own pages lead to Settings on an install without it.
	if (!ASSISTANT_SECTIONS.includes(section)) return page
	return <WithAssistant otherwise="/settings">{page}</WithAssistant>
}

export const Route = createFileRoute("/settings/$section")({
	validateSearch: z.object({
		checkout: z.catch(z.optional(z.enum(["success", "pack_success"])), undefined),
		limit: z.catch(z.optional(z.enum(["messages", "imports", "recipes"])), undefined),
		connect: z.catch(z.optional(z.string()), undefined),
	}),
	beforeLoad: ({ params, search }) => {
		if (isSettingsSection(params.section)) return
		const section = movedSection(params.section)
		throw section
			? redirect({ to: "/settings/$section", params: { section }, search, replace: true })
			: redirect({ to: "/settings", replace: true })
	},
	component: Section,
})
