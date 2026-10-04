// Account: who is signed in, a copy of the household's data, sign out, and the way to delete the
// account (its own page, behind typed DELETE and a confirm).
import { useRunAction } from "@/actions"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { useCurrentUser } from "../data"
import { Group, Monogram, Row, SectionLinkRow } from "./parts"
import { SIGN_OUT } from "./shell-actions"
import { Loaded } from "./states"

/** Saves the export file the backend prepared (a short-lived link). */
function download(url: string) {
	const link = document.createElement("a")
	link.href = url
	link.download = "buna-export.json"
	link.rel = "noopener"
	document.body.append(link)
	link.click()
	link.remove()
}

function ExportData() {
	const { run, pending } = useRunAction("export_data")
	const exportNow = async () => {
		const result = await run({})
		if (result.ok) download((result.data as { url: string }).url)
	}
	return (
		<Button
			variant="row"
			disabled={pending}
			onClick={exportNow}
			className="min-h-13 justify-start gap-md text-body"
		>
			<Icon name="download" size="md" className="text-label-secondary" />
			<span className="flex-1">{pending ? "Preparing…" : "Export my data"}</span>
		</Button>
	)
}

export function SignOutButton({ className }: { className?: string }) {
	const { run, pending } = useRunAction(SIGN_OUT)
	return (
		<Button variant="row" disabled={pending} onClick={() => void run({})} className={className}>
			<span className="flex-1">Sign out</span>
			<Icon name="signOut" size="md" className="text-label-secondary" />
		</Button>
	)
}

export function AccountSection() {
	const me = useCurrentUser()
	return (
		<>
			<Loaded value={me} rows={1}>
				{(user) => (
					<Group label="Profile">
						<Row
							leading={<Monogram name={user?.name ?? user?.email ?? ""} className="size-11" />}
							title={user?.name ?? "No name yet"}
							detail={user?.email ?? undefined}
						/>
					</Group>
				)}
			</Loaded>
			<Group label="Data" footer="A copy of your household's recipes, plans, lists and context.">
				<ExportData />
			</Group>
			<Group>
				<SignOutButton className="min-h-13 text-body" />
			</Group>
			<Group>
				<SectionLinkRow section="delete-account" title="Delete account & all data" icon="delete" />
			</Group>
		</>
	)
}
