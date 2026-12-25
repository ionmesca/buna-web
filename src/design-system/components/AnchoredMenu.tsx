// The desktop shape of AdaptiveMenu, which is what screens use: the rows as a menu on the control.
import { Fragment, useId } from "react"
import { Icon } from "../icons/Icon"
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	type DropdownMenuHandle,
	DropdownMenuIcon,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "../primitives/dropdown-menu"
import {
	isChoice,
	keyOf,
	type MenuRow,
	type MenuSection,
	type MenuShapeProps,
	ordered,
	useHanging,
} from "./menu-rows"

/** A row's words, in either shape. */
export function RowText({ row }: { row: MenuRow }) {
	if (!row.detail) return row.label
	return (
		<span className="flex min-w-0 flex-col">
			{row.label}
			<span className="text-caption text-label-secondary">{row.detail}</span>
		</span>
	)
}

/** With a `handle`, its trigger is mounted apart from it (AdaptiveMenu). */
export function AnchoredMenu(props: MenuShapeProps & { handle?: DropdownMenuHandle }) {
	const { label, title = label, description, sections, trigger, open, onOpenChange } = props
	const { anchor, finalFocus } = useHanging(props)
	const about = useId()
	const wordy = description || sections.some((s) => s.note || s.rows.some((row) => row.detail))
	return (
		<DropdownMenu open={open} onOpenChange={(next) => onOpenChange(next)} handle={props.handle}>
			{trigger && !props.handle ? <DropdownMenuTrigger render={trigger} /> : null}
			<DropdownMenuContent
				aria-label={trigger ? undefined : label}
				aria-describedby={description ? about : undefined}
				anchor={anchor}
				finalFocus={finalFocus}
				side={props.side}
				align={props.align}
				alignOffset={props.alignOffset}
				className={wordy ? "w-75" : "max-w-80"}
			>
				{description ? (
					<div id={about} className="flex flex-col gap-0.5 px-md pt-sm pb-sm">
						<span className="text-subtitle-strong text-label-primary">{title}</span>
						<span className="tabular text-caption text-label-secondary">{description}</span>
					</div>
				) : null}
				{sections.map((section, index) => (
					<Fragment key={section.label ?? keyOf(section.rows[0] as MenuRow)}>
						{index > 0 || description ? <DropdownMenuSeparator /> : null}
						<MenuRows section={section} />
						{section.note ? (
							<>
								<DropdownMenuSeparator />
								<p className="px-md py-sm text-caption text-label-secondary">{section.note}</p>
							</>
						) : null}
					</Fragment>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	)
}

function MenuRows({ section }: { section: MenuSection }) {
	if (isChoice(section.rows))
		return (
			<DropdownMenuRadioGroup
				value={section.rows.filter((row) => row.selected).map(keyOf)[0] ?? null}
			>
				{section.rows.map((row) => (
					<DropdownMenuRadioItem
						key={keyOf(row)}
						value={keyOf(row)}
						label={row.label}
						closeOnClick
						className={row.detail && "py-sm"}
						onClick={() => {
							if (!row.selected) row.onSelect()
						}}
					>
						<RowText row={row} />
					</DropdownMenuRadioItem>
				))}
			</DropdownMenuRadioGroup>
		)
	const rows = ordered(section.rows)
	return (
		<DropdownMenuGroup>
			{section.label ? <DropdownMenuLabel>{section.label}</DropdownMenuLabel> : null}
			{rows.map((row, index) => (
				<Fragment key={keyOf(row)}>
					{row.destructive && index > 0 && !rows[index - 1]?.destructive ? (
						<DropdownMenuSeparator />
					) : null}
					<ActionRow row={row} />
				</Fragment>
			))}
		</DropdownMenuGroup>
	)
}

function ActionRow({ row }: { row: MenuRow }) {
	const act = {
		label: row.label,
		closeOnClick: !row.stays,
		className: row.detail && "py-sm",
		onClick: () => row.onSelect(),
	}
	if (row.selected !== undefined)
		return (
			<DropdownMenuCheckboxItem {...act} checked={row.selected}>
				<RowText row={row} />
			</DropdownMenuCheckboxItem>
		)
	return (
		<DropdownMenuItem {...act} variant={row.destructive ? "destructive" : "default"}>
			<RowText row={row} />
			{row.icon ? (
				<DropdownMenuIcon>
					<Icon name={row.icon} />
				</DropdownMenuIcon>
			) : null}
		</DropdownMenuItem>
	)
}
