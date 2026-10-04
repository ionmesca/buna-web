// Account: who is signed in, the households they belong to (one is the default), a copy of the
// household's data, sign out, and the way to delete the account (its own page, behind typed DELETE
// and a confirm).
import { useCallback, useEffect, useRef, useState } from "react"
import { useRunAction } from "@/actions"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import { type HouseholdSummary, useCurrentUser, useHouseholds } from "../data"
import { Group, Monogram, Row, SectionLinkRow } from "./parts"
import { SIGN_OUT } from "./shell-actions"
import { Loaded } from "./states"

function ExportData() {
	const { run, pending } = useRunAction("export_data")
	return (
		<Button
			variant="row"
			disabled={pending}
			onClick={() => void run({})}
			className="min-h-13 justify-start gap-md text-body"
		>
			<Icon name="download" size="md" className="text-label-secondary" />
			<span className="flex-1">{pending ? "Preparing…" : "Export my data"}</span>
		</Button>
	)
}

/**
 * Where focus lands after a switch: the pressed button goes, so the new Default label takes it.
 * A request is used once, and dropped as soon as focus moves anywhere else, so a later switch (made
 * in another tab, say) never pulls focus back to this list.
 */
type SwitchFocus = { id: string; on: "label" | "button" } | null

/** Focus is still this switch's: on its label or button, or lost when one of them went away. */
function focusStaysWith(householdId: string) {
	const active = document.activeElement
	if (!active || active === document.body) return true
	return active instanceof HTMLElement && active.dataset.switchFocus === householdId
}

function HouseholdLine({
	household,
	focus,
	pending,
	onMakeDefault,
	onFocusTaken,
}: {
	household: HouseholdSummary
	focus: SwitchFocus
	pending: boolean
	onMakeDefault(): void
	onFocusTaken(): void
}) {
	const label = useRef<HTMLSpanElement>(null)
	const button = useRef<HTMLButtonElement>(null)
	const mine = focus?.id === household.householdId
	useEffect(() => {
		if (!mine) return
		const target = household.isDefault
			? focus?.on === "label" && label.current
			: focus?.on === "button" && button.current
		if (!target) return
		target.focus()
		onFocusTaken()
	}, [mine, focus, household.isDefault, onFocusTaken])
	return (
		<Row
			leading={<Icon name="household" size="md" className="text-label-secondary" />}
			title={household.name}
			detail={household.role === "owner" ? "Owner" : "Member"}
			trailing={
				household.isDefault ? (
					// A state, not an action (the Make default button on the other rows is). It takes
					// focus only when a switch removed the button that had it.
					<span
						ref={label}
						tabIndex={-1}
						data-switch-focus={household.householdId}
						className="shrink-0 rounded-sm text-caption text-label-secondary"
					>
						Default
					</span>
				) : (
					<Button
						ref={button}
						data-switch-focus={household.householdId}
						variant="ordinary"
						size="sm"
						className="min-h-(--touch-target) shrink-0 desktop:min-h-8"
						disabled={pending}
						aria-label={`Make ${household.name} the default`}
						onClick={onMakeDefault}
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
	const { run, pending } = useRunAction("set_default_household")
	const [focus, setFocus] = useState<SwitchFocus>(null)
	const [said, setSaid] = useState("")
	const focusTaken = useCallback(() => setFocus(null), [])
	useEffect(() => {
		if (!focus) return
		const moved = (event: FocusEvent) => {
			const target = event.target instanceof HTMLElement ? event.target : null
			if (target?.dataset.switchFocus !== focus.id) setFocus(null)
		}
		document.addEventListener("focusin", moved)
		return () => document.removeEventListener("focusin", moved)
	}, [focus])
	const makeDefault = async (household: HouseholdSummary) => {
		const id = household.householdId
		setSaid("")
		setFocus({ id, on: "label" })
		const result = await run({ householdId: id })
		if (result.ok) setSaid(`${household.name} is now your default household.`)
		// Refused: the label the switch showed at once goes back to a button, which takes focus back
		// unless the person has moved on meanwhile.
		else if (focusStaysWith(id)) setFocus({ id, on: "button" })
	}
	return (
		<Loaded value={households} rows={1}>
			{(rows) =>
				rows.length > 0 ? (
					<>
						<Group
							label="Households"
							footer="The default is the one Buna opens on, plans for and shops for."
						>
							{rows.map((household) => (
								<HouseholdLine
									key={household.householdId}
									household={household}
									focus={focus}
									pending={pending}
									onMakeDefault={() => void makeDefault(household)}
									onFocusTaken={focusTaken}
								/>
							))}
						</Group>
						<p role="status" className="sr-only">
							{said}
						</p>
					</>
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
