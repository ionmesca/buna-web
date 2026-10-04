// "Cooking for four" (prototype v5 › house): who was understood, one row each with what the sentence
// said about them and their own Keep off picks, then Keep off. "Looks right" saves the table and
// asks for the first plan; a failure stays on this screen with the reason and the button to try
// again.
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import type { KeepOffPick } from "../allergens"
import { type Person, tableTitle } from "../rules"
import { Frame, PrimaryButton } from "./Frame"
import { KeepOff } from "./KeepOff"
import { echoFor } from "./keep-off-ui"
import { Monogram } from "./Monogram"

export const seatName = (person: Person) => (person.you ? "You" : person.name)

function PersonRow({ person, picks }: { person: Person; picks: KeepOffPick[] }) {
	const name = seatName(person)
	const echo = echoFor(picks, name)
	return (
		<li className="flex min-h-15 items-center gap-md py-xs">
			<Monogram name={name} size={40} />
			<span className="flex min-w-0 flex-1 flex-col">
				<span className="text-row-title text-label-primary">{name}</span>
				{person.note ? (
					<span className="text-subtitle text-label-secondary">{person.note}</span>
				) : null}
				{echo ? (
					<span className="flex items-start gap-xs font-semibold text-subtitle text-label-primary">
						<Icon name="removeCircle" size="xs" className="mt-0.5" />
						<span>
							<span className="sr-only">Keeps off </span>
							{echo}
						</span>
					</span>
				) : null}
			</span>
			<span className="grid size-6 shrink-0 place-items-center rounded-full bg-action-affirmative text-ink-on-solid">
				<Icon name="check" size="xs" />
			</span>
		</li>
	)
}

export interface CookingStepProps {
	people: Person[]
	picks: KeepOffPick[]
	onPicks: (picks: KeepOffPick[]) => void
	onConfirm: () => void
	onBack: () => void
	saving?: boolean
	/** The calm sentence from a failed save, shown above the button. */
	error?: string | null
}

export function CookingStep({
	people,
	picks,
	onPicks,
	onConfirm,
	onBack,
	saving,
	error,
}: CookingStepProps) {
	return (
		<Frame
			title={tableTitle(people.length)}
			step={{ at: 1, of: 3 }}
			onBack={onBack}
			primary={
				<>
					{error ? (
						<p role="alert" className="pb-sm text-center text-body text-error-ink">
							{error}
						</p>
					) : null}
					<PrimaryButton onClick={onConfirm} disabled={saving} aria-busy={saving || undefined}>
						Looks right
					</PrimaryButton>
				</>
			}
		>
			<ul aria-label="At the table" className={cn("flex flex-col")}>
				{people.map((person) => (
					<PersonRow key={seatName(person)} person={person} picks={picks} />
				))}
			</ul>
			<KeepOff seats={people.map(seatName)} picks={picks} onPicks={onPicks} />
		</Frame>
	)
}
