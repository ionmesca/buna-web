// The table on the sign-in page: food animals wait for dinner, and signing in brings it. They watch the
// email being typed; while the mail is on its way they knock with their forks and the snail sets off;
// every digit of the code puts a dish on the table, and any other way in brings all six at once. For a
// password they close their eyes, and two of them peek when it is shown. Decorative, hidden from
// screen readers: the form says everything in words. Design notes:
// docs/decisions/2026-12-28-sign-in-table.md.
import { type CSSProperties, type RefObject, useEffect, useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { COMPANY, DISHES, type Guest, guestPicture, SNAIL } from "./guests"
import { followPage, refuse } from "./table-motion"
import "./table.css"

export type Eyes = "open" | "shut" | "peek"

export interface TableMood {
	/** Dishes on the table: the digits typed so far, or all of them once someone is on their way in. */
	served: number
	/** The code is in the mail: the snail is on its way too. */
	mailed: boolean
	/** How often the page has said no. */
	refusals: number
	eyes: Eyes
}

const vars = (values: Record<string, number | string>) => values as CSSProperties

function Seat({ guest, index, fed }: { guest: Guest; index: number; fed: boolean }) {
	return (
		<span
			data-guest={guest.name}
			data-fed={fed ? "" : undefined}
			className="si-guest"
			style={vars({ "--x": guest.x, "--y": guest.y, "--w": guest.size, "--i": index })}
		>
			<span className="si-lean">
				<span data-body className="si-body">
					<img src={guestPicture(guest.name)} alt="" draggable={false} />
					{guest.eyes.map(([x, y]) => (
						<span
							key={x}
							className={cn("si-eye", guest.pale && "si-pale")}
							style={{ left: `${x}%`, top: `${y}%` }}
						/>
					))}
					{guest.tools?.map(([tool, x, y]) => (
						<img
							key={tool}
							src={`/art/table/${tool}.webp`}
							alt=""
							draggable={false}
							className="si-tool"
							style={{ left: `${x}%`, top: `${y}%` }}
						/>
					))}
				</span>
			</span>
		</span>
	)
}

/** True while several dishes come at once (Google, Apple, a pasted code): they land one after another. */
function useRush(served: number): boolean {
	const [seen, setSeen] = useState({ served, rush: false })
	if (seen.served !== served) setSeen({ served, rush: served - seen.served > 1 })
	return seen.rush
}

export function SignInTable({
	page,
	served,
	mailed,
	refusals,
	eyes,
}: TableMood & { page: RefObject<HTMLElement | null> }) {
	const stage = useRef<HTMLDivElement>(null)
	const rush = useRush(served)
	useEffect(() => {
		if (page.current && stage.current) return followPage(page.current, stage.current)
	}, [page])
	useEffect(() => {
		if (refusals > 0 && stage.current) refuse(stage.current)
	}, [refusals])
	const all = served >= DISHES.length
	return (
		<div aria-hidden="true" className="si-scene">
			<div
				ref={stage}
				className="si-stage"
				data-eyes={eyes}
				data-laid={mailed || served > 0 ? "" : undefined}
				data-hungry={mailed && served === 0 ? "" : undefined}
				data-rush={rush ? "" : undefined}
				data-snail={all ? "here" : mailed ? "coming" : "away"}
			>
				<div className="si-seats si-company">
					{COMPANY.map((guest, index) => (
						<Seat key={guest.name} guest={guest} index={index} fed={index < served} />
					))}
				</div>
				<div className="si-cloth" />
				<div className="si-seats si-late">
					<Seat guest={SNAIL} index={COMPANY.length} fed={all} />
				</div>
				<div className="si-seats">
					{DISHES.map((dish, index) => (
						<img
							key={dish}
							src={guestPicture(`dish-${dish}`)}
							alt=""
							draggable={false}
							data-on={index < served ? "" : undefined}
							className="si-dish"
							style={vars({ "--i": index, "--row": index % 2 })}
						/>
					))}
				</div>
			</div>
		</div>
	)
}
