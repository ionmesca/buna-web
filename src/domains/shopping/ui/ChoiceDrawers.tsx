// The two single-choice drawers the list's controls open (native ActionDrawer "Group by" and the
// shared units drawer, scope list: Measure's own rows and note, so the list and the Read page can
// never offer two ways to say "show me ounces"). A row per option, the chosen one carrying the
// check; picking closes. On the desktop each drops from its own control as a popover.

import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { UNITS_NOTE, type UnitsLens, unitsLensOptions } from "@/domains/measure"
import type { Grouping } from "../rules"

interface Option<V extends string> {
	value: V
	label: string
	detail?: string
}

function ChoiceDrawer<V extends string>({
	open,
	title,
	options,
	value,
	note,
	onPick,
	onClose,
	align,
}: {
	open: boolean
	/** Desktop: the popover lines up with its control (Group by sits left, Units right). */
	align: "start" | "end"
	title: string
	options: readonly Option<V>[]
	value: V
	note?: string
	onPick(value: V): void
	onClose(): void
}) {
	return (
		<Drawer open={open} onOpenChange={(next) => !next && onClose()} desktop="popover" align={align}>
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>{title}</DrawerTitle>
				</DrawerHeader>
				<DrawerSection>
					{options.map((option) => (
						<Button
							key={option.value}
							variant="row"
							aria-pressed={option.value === value}
							onClick={() => {
								onClose()
								if (option.value !== value) onPick(option.value)
							}}
						>
							<span className="flex flex-col">
								{option.label}
								{option.detail ? (
									<span className="text-footnote text-label-secondary">{option.detail}</span>
								) : null}
							</span>
							{option.value === value ? (
								<Icon name="check" className="text-affirmative-ink" />
							) : null}
						</Button>
					))}
				</DrawerSection>
				{note ? <p className="px-lg text-footnote text-label-secondary">{note}</p> : null}
			</DrawerContent>
		</Drawer>
	)
}

const GROUPINGS = [
	{ value: "aisle", label: "By aisle" },
	{ value: "recipe", label: "By recipe" },
] as const satisfies readonly Option<Grouping>[]

export function GroupingDrawer(props: {
	open: boolean
	value: Grouping
	onPick(value: Grouping): void
	onClose(): void
}) {
	return <ChoiceDrawer title="Group by" options={GROUPINGS} align="start" {...props} />
}

const LENSES: readonly Option<UnitsLens>[] = unitsLensOptions("list").map((option) => ({
	value: option.lens,
	label: option.label,
	detail: option.detail,
}))

export function UnitsDrawer(props: {
	open: boolean
	value: UnitsLens
	onPick(value: UnitsLens): void
	onClose(): void
}) {
	return <ChoiceDrawer title="Units" options={LENSES} note={UNITS_NOTE} align="end" {...props} />
}
