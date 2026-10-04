// Account: who is signed in, the households they belong to (one is the default), a copy of the
// household's data, sign out, and the way to delete the account (its own page, behind typed DELETE
// and a confirm).
import { useRunAction } from "@/actions"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type HouseholdSummary, useCurrentUser, useHouseholds } from "../data"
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

function HouseholdLine({ household }: { household: HouseholdSummary }) {
	const { run, pending } = useRunAction("set_default_household")
	return (
		<Row
			leading={<Icon name="household" size="md" className="text-label-secondary" />}
			title={household.name}
			detail={household.role === "owner" ? "Owner" : "Member"}
			trailing={
				household.isDefault ? (
					// A state, not an action: the Make default button on the other rows is.
					<span className="shrink-0 text-caption text-label-secondary">Default</span>
				) : (
					<Button
						variant="ordinary"
						size="sm"
						className="shrink-0"
						disabled={pending}
						aria-label={`Make ${household.name} the default`}
						onClick={() => void run({ householdId: household.householdId })}
					>
						Make default
					</Button>
				)
			}
		/>
	)
}

function Households() {
	const households = useHouseholds()
	return (
		<Loaded value={households} rows={1}>
			{(rows) =>
				rows.length > 0 ? (
					<Group
						label="Households"
						footer="The default is the one Buna opens on, plans for and shops for."
					>
						{rows.map((household) => (
							<HouseholdLine key={household.householdId} household={household} />
						))}
					</Group>
				) : null
			}
		</Loaded>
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
			<Households />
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
