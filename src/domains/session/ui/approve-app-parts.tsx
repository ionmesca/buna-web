// What the approval page says before Allow: who asks, what it could do, and whose Buna it is.
import { AgentTile } from "@/design-system/components/AgentTile"
import { BunaTile } from "@/design-system/components/BunaMark"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { Approver, chosenHousehold } from "../approval-data"
import type { ConnectingApp } from "../connecting-app"
import { grantRows } from "../grant-rows"
import { HouseholdPicker } from "./HouseholdPicker"

/** The household and account being opened, and the way to another. */
export function Whose({
	approver,
	household,
	busy,
	onHousehold,
	onSwitch,
}: {
	approver: Extract<Approver, { status: "ready" }>
	household: ReturnType<typeof chosenHousehold>
	busy: boolean
	onHousehold(householdId: string): void
	onSwitch(): void
}) {
	return (
		<div className="mt-lg flex items-center justify-between gap-md border-divider border-t-(length:--hairline) pt-md text-left">
			<div className="min-w-0">
				<HouseholdPicker
					households={approver.households}
					household={household}
					onChange={onHousehold}
				/>
				<p className="wrap-anywhere text-footnote text-label-secondary">
					{approver.account.email ?? approver.account.name}
				</p>
			</div>
			<Button
				variant="quiet"
				size="sm"
				className="-mr-md shrink-0 pointer-coarse:min-h-(--touch-target)"
				disabled={busy}
				onClick={onSwitch}
			>
				Switch account
			</Button>
		</div>
	)
}

export function WhoAsks({ app }: { app: ConnectingApp }) {
	return (
		<>
			<div className="mb-lg flex items-center justify-center gap-md text-label-secondary">
				<BunaTile side={56} />
				<Icon name="link" size="md" />
				{app.mark ? (
					<AgentTile mark={app.mark} name={app.initial} size={56} />
				) : (
					<span
						aria-hidden
						className="grid size-14 place-items-center rounded-card bg-background text-heading text-label-primary shadow-hairline"
					>
						{app.initial}
					</span>
				)}
			</div>
			<h1 className="text-balance wrap-anywhere text-heading">
				Let {app.name ?? "this app"} use your Buna?
			</h1>
			<p className="wrap-anywhere text-footnote text-label-secondary">{app.place}</p>
			{app.caution ? (
				<p role="alert" className="mt-sm text-balance text-error-ink">
					{app.caution}
				</p>
			) : null}
		</>
	)
}

export function Grant({ scopes, nothing }: { scopes: readonly string[]; nothing: boolean }) {
	if (nothing)
		return (
			<p className="mt-xl mb-md">It asks for nothing in your Buna, so there is nothing to allow.</p>
		)
	return (
		<>
			<ul aria-live="polite" className="mt-lg mb-md text-left">
				{grantRows(scopes).map((row) => (
					<li key={row.text} className="flex gap-md py-sm">
						<Icon name={row.icon} size="md" className="mt-px shrink-0 text-label-secondary" />
						<span>{row.text}</span>
					</li>
				))}
			</ul>
			<p className="text-left text-pretty text-footnote text-label-secondary">
				It can't add or remove people, change billing or delete your account. It stays connected
				until you disconnect it in Settings.
			</p>
		</>
	)
}
