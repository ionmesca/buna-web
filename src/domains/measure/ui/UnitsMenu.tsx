// The units switcher both the Read page and Shopping open (native UnitsDrawer): three choices, each
// saying what it buys you, and the spoons caveat under them. On the phone it is a bottom drawer (a
// choice that moves every amount on the page rises from the thumb); on the desktop it drops from
// its trigger. Picking applies at once and closes. The caller supplies the trigger.
import type { ReactElement } from "react"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import {
	Drawer,
	DrawerClose,
	DrawerContent,
	DrawerDescription,
	DrawerFooter,
	DrawerHeader,
	DrawerSection,
	DrawerTitle,
	DrawerTrigger,
} from "@/design-system/primitives/drawer"
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/design-system/primitives/dropdown-menu"
import { UNITS_NOTE, type UnitsLens, unitsLensOptions } from "../rules"

export interface UnitsMenuProps {
	/** "recipe" speaks of the recipe in front of you, "list" of every recipe behind a list. */
	scope: "recipe" | "list"
	lens: UnitsLens
	onPick(lens: UnitsLens): void
	/** Desktop frame: an anchored menu. Phone: a bottom drawer. */
	desktop: boolean
	/** The control that opens it (rendered by Base UI as the trigger). */
	trigger: ReactElement
}

function Choice({ label, detail }: { label: string; detail: string }) {
	return (
		<span className="flex min-w-0 flex-col items-start">
			<span>{label}</span>
			<span className="text-subtitle text-label-secondary">{detail}</span>
		</span>
	)
}

export function UnitsMenu({ scope, lens, onPick, desktop, trigger }: UnitsMenuProps) {
	const options = unitsLensOptions(scope)
	if (desktop)
		return (
			<DropdownMenu>
				<DropdownMenuTrigger render={trigger} />
				{/* Drops from the trigger's own edge into the page, never back over the sidebar; each
				    two-line choice is its own padded row with a gap, so the three don't read as one block. */}
				<DropdownMenuContent align="start" className="w-[300px]">
					<DropdownMenuRadioGroup
						className="flex flex-col gap-[2px]"
						value={lens}
						onValueChange={(value) => onPick(value as UnitsLens)}
					>
						{options.map((option) => (
							<DropdownMenuRadioItem
								key={option.lens}
								value={option.lens}
								closeOnClick
								className="py-sm"
							>
								<Choice label={option.label} detail={option.detail} />
							</DropdownMenuRadioItem>
						))}
					</DropdownMenuRadioGroup>
					<DropdownMenuSeparator />
					<p className="px-md py-sm text-caption text-label-secondary">{UNITS_NOTE}</p>
				</DropdownMenuContent>
			</DropdownMenu>
		)
	return (
		<Drawer>
			<DrawerTrigger render={trigger} />
			<DrawerContent>
				<DrawerHeader>
					<DrawerTitle>Units</DrawerTitle>
				</DrawerHeader>
				<section aria-label="Units" className="flex flex-col gap-sm">
					<DrawerSection>
						{options.map((option) => (
							<DrawerClose
								key={option.lens}
								render={
									<Button
										variant="row"
										aria-pressed={option.lens === lens}
										onClick={() => onPick(option.lens)}
									/>
								}
							>
								<Choice label={option.label} detail={option.detail} />
								{option.lens === lens ? (
									<Icon name="check" className="text-selection-mark" />
								) : null}
							</DrawerClose>
						))}
					</DrawerSection>
					<DrawerDescription className="px-lg text-footnote">{UNITS_NOTE}</DrawerDescription>
				</section>
				<DrawerFooter />
			</DrawerContent>
		</Drawer>
	)
}
