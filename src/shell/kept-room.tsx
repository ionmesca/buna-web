// The component of a kept room's route (/plan, /library, /shopping).
import { useSearch } from "@tanstack/react-router"
import type { ComponentType } from "react"
import { KeptScreen } from "./kept"
import { addRoom, type KeptId } from "./kept-ahead"

/**
 * `Screen` with the route's search, kept once left unless `keep` says otherwise (kept.tsx), and
 * drawn ahead from the moment this route's code has loaded (kept-ahead.ts).
 */
export function keptRoom<S>(
	id: KeptId,
	Screen: ComponentType<{ search: S }>,
	keep: (search: S) => boolean = () => true,
) {
	addRoom(id, Screen)
	return function KeptRoomRoute() {
		const search = useSearch({ strict: false })
		return <KeptScreen id={id} Screen={Screen} search={search as S} keep={keep(search as S)} />
	}
}
