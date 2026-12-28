// The coming evenings, beside the list on the desktop (the shell's card for what rests there) and as a
// strip over it on a phone and in a narrow window, where each day opens as a sheet. Tonight comes first.
import { type ComponentType, type ReactNode, useState } from "react"
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/design-system/primitives/drawer"
import { type Day, dayLabel } from "@/lib/days"
import type { Evening } from "../evenings"
import { usePlanHost } from "./context"
import { DayStrip } from "./DayStrip"
import { EveningTable } from "./EveningTable"

export type Beside = ComponentType<{ title: string; onClose?(): void; children: ReactNode }>

const nameOf = (day: Day, today: Day) => (day === today ? "Tonight" : dayLabel(day, today))

export function EveningBeside({ evenings, Beside }: { evenings: Evening[]; Beside: Beside }) {
	const { today } = usePlanHost()
	const [day, setDay] = useState<Day | null>(null)
	// A day that is over is no longer among them: tonight again.
	const chosen = evenings.find((evening) => evening.day === day) ?? evenings[0]
	if (!chosen) return <Beside title="Tonight">{null}</Beside>
	return (
		<Beside title={nameOf(chosen.day, today)}>
			<div className="flex flex-1 flex-col justify-center px-xl py-lg">
				<EveningTable evening={chosen} served={day !== null} />
			</div>
			<DayStrip
				evenings={evenings}
				chosen={chosen.day}
				onChoose={setDay}
				className="mx-auto max-w-125 shrink-0 px-xl pt-sm pb-xl"
			/>
		</Beside>
	)
}

export function EveningStrip({ evenings }: { evenings: Evening[] }) {
	const { openEvening } = usePlanHost()
	return (
		<DayStrip
			evenings={evenings}
			onChoose={openEvening}
			className="px-xl pt-sm desktop:max-w-125 desktop:px-lg"
		/>
	)
}

export function EveningSheet({ evening, onClose }: { evening: Evening; onClose(): void }) {
	const { today } = usePlanHost()
	return (
		<Drawer open onOpenChange={(open) => !open && onClose()}>
			<DrawerContent data-testid="evening-sheet" size="narrow">
				<DrawerHeader>
					<DrawerTitle>{nameOf(evening.day, today)}</DrawerTitle>
				</DrawerHeader>
				<div className="pb-lg">
					<EveningTable evening={evening} />
				</div>
			</DrawerContent>
		</Drawer>
	)
}
