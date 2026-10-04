// The household a form was opened for. Native has one household per app; the web can switch in
// another tab, and an import, a bulk paste or a review must never land in whichever household is
// current at submit. Fixed the first time the household is known; `moved` names both households
// once the person's current household is no longer that one, so the form can refuse in words.
import { useState } from "react"
import { useHousehold } from "@/domains/household"

type Named = { id: string; name: string }

export interface OpenedHousehold {
	/** The household this form writes to; undefined until it is known. */
	id?: string
	/** Set when the current household changed after the form opened. */
	moved?: { from: string; to: string }
}

export function useOpenedHousehold(): OpenedHousehold {
	const household = useHousehold()
	const current = household.status === "ready" ? household.data : null
	const [opened, setOpened] = useState<Named | null>(() =>
		current ? { id: current.id, name: current.name } : null,
	)
	if (!opened && current) setOpened({ id: current.id, name: current.name })
	if (!opened) return {}
	if (current && current.id !== opened.id)
		return { id: opened.id, moved: { from: opened.name, to: current.name } }
	return { id: opened.id }
}

/** The input field that names the household, when it is known. */
export const householdField = (household: OpenedHousehold) =>
	household.id ? { householdId: household.id } : {}
