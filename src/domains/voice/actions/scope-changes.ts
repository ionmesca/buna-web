// A Talk belongs to the scope it was pressed in (whole-release review P2). The first Talk loads the
// handler's code; a household switch or a sign-out meanwhile must not let that run open the mic in
// the next scope. room.ts reports each scope it sees; the action notes the count when it is
// pressed (when the runner asks for its code) and the handler gives up quietly if it moved. A press
// made before voice knew whose page it was (its host not yet mounted) has no count: it is answered
// as voice still loading, since a switch before then could not have been seen. Up front with the
// action metadata, so the count is there before the voice room loads.

/** null until voice knows whose page this is; then how many times that has changed. */
let changes: number | null = null

export const scopeChanges = (): number | null => changes

/** room.ts, on every scope it is told: the first one makes the count known, a change adds one. */
export function noteScope(changed: boolean): void {
	changes = changes === null ? 0 : changes + (changed ? 1 : 0)
}
