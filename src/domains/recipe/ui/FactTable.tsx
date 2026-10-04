// The one label/value facts table (native FactTable.swift): ruled rows, a hairline between rows and
// never after the last, labels leading and values trailing in tabular digits, and a quiet surface
// band on "of which" rows. Presentation only. Lives here until a second surface needs it (then
// the design system takes it; decision 2026-10-04-s6-read-page-web).
import { cn } from "@/design-system/cn"

export interface FactRow {
	label: string
	value: string
	subordinate?: boolean
}

export function FactTable({ rows, caption }: { rows: readonly FactRow[]; caption?: string }) {
	return (
		<table className="w-full border-collapse text-body">
			{caption ? <caption className="sr-only">{caption}</caption> : null}
			<tbody>
				{rows.map((row) => (
					<tr
						key={row.label}
						className={cn(
							"[&+&]:border-t-(length:--hairline) [&+&]:border-divider",
							row.subordinate ? "bg-surface text-label-secondary" : "text-label-primary",
						)}
					>
						<th
							scope="row"
							className={cn("py-md text-left font-normal", row.subordinate && "pl-md")}
						>
							{row.label}
						</th>
						<td className="py-md text-right tabular">{row.value}</td>
					</tr>
				))}
			</tbody>
		</table>
	)
}
