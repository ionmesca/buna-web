// A running timer's two choices, Add 1 minute and Stop timer (recipe-proto v1): a bottom sheet on
// a phone, a popover from the chip on desktop. The heading says which timer and what is left.
import type { ReactElement } from "react"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerContent,
	DrawerDescription,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
} from "@/design-system/primitives/drawer"
import { Popover, PopoverContent, PopoverTrigger } from "@/design-system/primitives/popover"
import { MENU_ROW } from "@/design-system/primitives/surfaces"
import { type CookTimer, timerView } from "../machine"

interface OptionsProps {
	timer: CookTimer
	now: number
	onAddMinute: (id: string) => void
	onStop: (id: string) => void
}

const left = (timer: CookTimer, now: number) =>
	`Step ${timer.stepIndex + 1} · ${timerView(timer, now).clock} left`

function Sheet({
	timer,
	now,
	onAddMinute,
	onStop,
	onClose,
}: OptionsProps & { onClose: () => void }) {
	return (
		<Drawer open onOpenChange={(open) => !open && onClose()}>
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>{timer.label}</DrawerTitle>
					<DrawerDescription className="tabular">{left(timer, now)}</DrawerDescription>
				</DrawerHeader>
				<DrawerSection>
					<Button variant="row" onClick={() => onAddMinute(timer.id)}>
						Add 1 minute
						<Icon name="add" size="lg" />
					</Button>
					<Button
						variant="row"
						onClick={() => {
							onStop(timer.id)
							onClose()
						}}
					>
						Stop timer
						<Icon name="stop" size="lg" />
					</Button>
				</DrawerSection>
			</DrawerContent>
		</Drawer>
	)
}

function OptionsPopover(
	props: OptionsProps & {
		open: boolean
		onOpenChange: (open: boolean) => void
		children: ReactElement
	},
) {
	const { timer, now, onAddMinute, onStop, open, onOpenChange, children } = props
	return (
		<Popover open={open} onOpenChange={onOpenChange}>
			<PopoverTrigger render={children} />
			<PopoverContent
				side="top"
				align="start"
				className="w-64 gap-xs p-sm"
				aria-label={`${timer.label} timer`}
			>
				<p className="tabular px-md pt-xs pb-sm text-footnote text-label-secondary">
					{timer.label} · {left(timer, now)}
				</p>
				<button type="button" className={MENU_ROW} onClick={() => onAddMinute(timer.id)}>
					<Icon name="add" size="sm" />
					Add 1 minute
				</button>
				<button
					type="button"
					className={MENU_ROW}
					onClick={() => {
						onStop(timer.id)
						onOpenChange(false)
					}}
				>
					<Icon name="stop" size="sm" />
					Stop timer
				</button>
			</PopoverContent>
		</Popover>
	)
}

export const TimerOptions = { Sheet, Popover: OptionsPopover }
