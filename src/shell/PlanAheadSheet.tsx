// Plan ahead with the person's own agent: the words to send the person's own agent, whose meals then
// arrive as suggestions to confirm. While no agent has connected, the way to connect one, and adding a
// meal by hand beside it.
import { useState } from "react"
import { useRunner } from "@/actions"
import { SkeletonText } from "@/design-system/components/Skeleton"
import { showToast } from "@/design-system/components/Toast"
import { Button, buttonVariants } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import type { OwnAgent } from "@/domains/settings"
import { writeClipboard } from "@/lib/copy-text"
import { shellUi, useShellUi } from "./ui-store"

function Ask({ name, request, opens }: OwnAgent) {
	const [sent, setSent] = useState(false)
	const copy = async () => {
		if (!(await writeClipboard(request)))
			return void showToast({ message: "Couldn't copy. Select the text and copy it yourself." })
		showToast({ message: "Copied" })
		if (!opens) return shellUi.close("planAhead")
		setSent(true)
		window.open(opens, "_blank", "noopener")
	}
	return (
		<>
			<DrawerHeader>
				<DrawerTitle>Plan ahead</DrawerTitle>
				<DrawerDescription>Send this to {name}.</DrawerDescription>
			</DrawerHeader>
			<DrawerSection>
				<p className="px-lg py-md text-body text-label-primary text-pretty select-text">
					{request}
				</p>
			</DrawerSection>
			<DrawerFooter>
				{sent && opens ? (
					// Safari lets nothing open after the copy, and anyone may come back for the chat.
					<a
						href={opens}
						target="_blank"
						rel="noopener"
						className={buttonVariants({ variant: "affirmative", size: "block" })}
						onClick={() => void writeClipboard(request)}
					>
						{`Open ${name}`}
					</a>
				) : (
					<Button variant="affirmative" size="block" onClick={() => void copy()}>
						{opens ? `Copy and open ${name}` : "Copy"}
					</Button>
				)}
			</DrawerFooter>
		</>
	)
}

function Connect() {
	const runner = useRunner()
	const go = (name: string, input: object) => () =>
		void runner.run(name, input, { source: "pointer" })
	return (
		<>
			<DrawerHeader>
				<DrawerTitle>Plan ahead</DrawerTitle>
				<DrawerDescription>Your own agent can suggest meals from your recipes.</DrawerDescription>
			</DrawerHeader>
			<DrawerSection>
				<DrawerClose
					render={<Button variant="row" />}
					onClick={go("open_settings_section", { section: "agents" })}
				>
					Connect your own agent
				</DrawerClose>
				<DrawerClose render={<Button variant="row" />} onClick={go("open_add_meal", {})}>
					Add a meal
				</DrawerClose>
			</DrawerSection>
		</>
	)
}

function Reading() {
	return (
		<>
			<DrawerHeader>
				<DrawerTitle>Plan ahead</DrawerTitle>
			</DrawerHeader>
			<DrawerSection>
				<SkeletonText lines={3} className="px-lg py-md" />
			</DrawerSection>
		</>
	)
}

function Content({ agent }: { agent: OwnAgent | null | undefined }) {
	if (agent === undefined) return <Reading />
	return agent ? <Ask {...agent} /> : <Connect />
}

export function PlanAheadSheet() {
	const { planAhead, ownAgent } = useShellUi()
	return (
		<Drawer open={planAhead} onOpenChange={(open) => (open ? null : shellUi.close("planAhead"))}>
			<DrawerContent size="narrow">
				<Content agent={ownAgent} />
			</DrawerContent>
		</Drawer>
	)
}
