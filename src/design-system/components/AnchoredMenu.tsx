// The desktop shape of AdaptiveMenu, which is what screens use: the rows as a menu on the control.
import { Fragment, useEffect, useId, useState } from "react"
import { cn } from "../cn"
import { Icon } from "../icons/Icon"
import {
	createMenuController,
	Menu,
	MenuCheckboxItem,
	MenuContent,
	MenuGroup,
	MenuGroupLabel,
	MenuIcon,
	MenuItem,
	MenuRadioGroup,
	MenuRadioItem,
	MenuSeparator,
} from "../primitives/menu"
import { useFreshWhenHidden } from "../when-hidden"
import {
	isChoice,
	keyOf,
	type MenuRow,
	type MenuSection,
	type MenuShapeProps,
	marked,
	ordered,
	useHanging,
} from "./menu-rows"

/** What a row starts with, in either shape: its glyph, its sign or its picture. */
export function RowMark({ row, size }: { row: MenuRow; size?: "lg" }) {
	if (row.icon) return <Icon name={row.icon} size={size} />
	if (row.picture)
		return (
			<img
				src={row.picture}
				alt=""
				className={cn("max-w-none object-contain", size === "lg" ? "size-9" : "size-6")}
			/>
		)
	return row.sign ? <span className="text-subtitle-strong">{row.sign}</span> : null
}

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

/** Opened by its caller; it hangs from whatever was pressed. */
export function AnchoredMenu(props: MenuShapeProps) {
	const { label, title = label, description, sections, open, onOpenChange } = props
	const { anchor, finalFocus } = useHanging(props)
	const [menu] = useState(() => createMenuController())
	// Opened by a prop, a menu does not know what asked for it: the keyboard starts on the first row,
	// a press leaves every row unmarked and the arrows ready.
	useEffect(() => {
		if (open) menu.open({ focus: anchor?.matches(":focus-visible") ? "first" : "popup" })
	}, [open, menu, anchor])
	const about = useId()
	const turn = useFreshWhenHidden(open)
	const wordy = description || sections.some((s) => s.note || s.rows.some((row) => row.detail))
	return (
		<Menu key={turn} controller={menu} open={open} onOpenChange={(next) => onOpenChange(next)}>
			<MenuContent
				aria-label={label}
				aria-describedby={description ? about : undefined}
				anchor={anchor}
				finalFocus={finalFocus}
				side={props.side}
				align={props.align}
				alignOffset={props.alignOffset}
				className={wordy ? "w-75" : "max-w-80"}
			>
				{description ? (
					<div className="flex items-center gap-md px-md pt-sm pb-sm">
						{props.picture}
						<div id={about} className="flex min-w-0 flex-col gap-0.5">
							<span className="text-subtitle-strong text-label-primary">{title}</span>
							<span className="tabular text-caption text-label-secondary">{description}</span>
						</div>
					</div>
				) : null}
				{sections.map((section, index) => (
					<Fragment key={section.label ?? keyOf(section.rows[0] as MenuRow)}>
						{index > 0 || description ? <MenuSeparator /> : null}
						<MenuRows section={section} />
						{section.note ? (
							<>
								<MenuSeparator />
								<p className="px-md py-sm text-caption text-label-secondary">{section.note}</p>
							</>
						) : null}
					</Fragment>
				))}
			</MenuContent>
		</Menu>
	)
}

/** The mark's place at the start of a row. */
function Mark({ row }: { row: MenuRow }) {
	return marked(row) ? (
		<MenuIcon>
			<RowMark row={row} />
		</MenuIcon>
	) : null
}

function MenuRows({ section }: { section: MenuSection }) {
	if (isChoice(section))
		return (
			<MenuRadioGroup
				value={section.rows.filter((row) => row.selected).map(keyOf)[0] ?? null}
				onValueChange={(key) => section.rows.find((row) => keyOf(row) === key)?.onSelect()}
			>
				{section.rows.map((row) => (
					<MenuRadioItem
						key={keyOf(row)}
						value={keyOf(row)}
						label={row.label}
						closeOnSelect
						className={row.detail && "py-sm"}
					>
						<Mark row={row} />
						<RowText row={row} />
					</MenuRadioItem>
				))}
			</MenuRadioGroup>
		)
	const rows = ordered(section.rows)
	return (
		<MenuGroup>
			{section.label ? <MenuGroupLabel>{section.label}</MenuGroupLabel> : null}
			{rows.map((row, index) => (
				<Fragment key={keyOf(row)}>
					{row.destructive && index > 0 && !rows[index - 1]?.destructive ? <MenuSeparator /> : null}
					<ActionRow row={section.many ? { ...row, stays: true } : row} />
				</Fragment>
			))}
		</MenuGroup>
	)
}

function ActionRow({ row }: { row: MenuRow }) {
	const act = {
		label: row.label,
		value: keyOf(row),
		closeOnSelect: !row.stays,
		className: row.detail && "py-sm",
	}
	if (row.selected !== undefined)
		return (
			<MenuCheckboxItem {...act} checked={row.selected} onCheckedChange={() => row.onSelect()}>
				<Mark row={row} />
				<RowText row={row} />
			</MenuCheckboxItem>
		)
	return (
		<MenuItem {...act} destructive={row.destructive} onSelect={() => row.onSelect()}>
			<Mark row={row} />
			<RowText row={row} />
		</MenuItem>
	)
}
