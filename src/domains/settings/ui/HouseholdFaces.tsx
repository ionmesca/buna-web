// Who lives here, at the foot of the sidebar: the members' pictures,
// you first, and the way to their page in Settings. Folded, only yours.
import { useRunAction } from "@/actions"
import { Avatar } from "@/design-system/components/Avatar"
import { useHousehold } from "@/domains/household"
import { useMembers } from "../data"
import { useCurrentUser } from "../status"

/** More than this and the row says how many are left out. */
const SHOWN = 4

export function HouseholdFaces({ folded }: { folded: boolean }) {
	const household = useHousehold()
	const members = useMembers(household.status === "ready" ? (household.data?.id ?? null) : null)
	const me = useCurrentUser()
	const { run } = useRunAction("open_settings_section")
	if (members.status !== "ready") return null
	const mine = me.status === "ready" ? me.data?.id : undefined
	const people = [...members.data].sort(
		(a, b) => Number(b.userId === mine) - Number(a.userId === mine),
	)
	const shown = people.slice(0, folded ? 1 : SHOWN)
	const more = people.length - shown.length
	return (
		<button
			type="button"
			aria-label="Your household"
			data-tip=""
			onClick={() => void run({ section: "household" })}
			className="press-scale flex cursor-pointer items-center rounded-capsule p-0.5 pointer-coarse:min-h-(--touch-target)"
		>
			{shown.map((member) => (
				<Avatar
					key={member.userId}
					name={member.displayName}
					photo={member.image}
					picture={member.picture}
					size={26}
					className="-ml-1.5 shadow-[0_0_0_2px_var(--color-bg-shell)] first:ml-0"
				/>
			))}
			{more > 0 && !folded ? (
				<span className="pl-xs text-footnote text-label-secondary tabular">+{more}</span>
			) : null}
		</button>
	)
}
