// A Talk belongs to the scope it was pressed in (whole-release review P2). The first Talk loads the
// handler's code; a household switch or a sign-out meanwhile must not let that run open the mic in
// the next scope. room.ts reports each scope it sees; the action notes the count when it is
// pressed (when the runner asks for its code) and the handler gives up quietly if it moved. A press
// made while voice does not know whose page it is has no count: its host not yet mounted, or the
// household not answering (the first answer still to come, or a known one gone quiet; a switch
// can land unseen then). It is answered as voice still loading, and a press from before that ends
// quietly when it runs. A person change counts at once, while their household loads. Up front with
// the action metadata, so the count is there before the room loads.

let changes = 0
let settled = false

/** null until voice knows whose page this is; then how many times that has changed. */
export const scopeChanges = (): number | null => (settled ? changes : null)

/** room.ts, on every scope it is told: whether it changed, and whether the page knows it now. */
export function noteScope(changed: boolean, known: boolean): void {
	if (changed) changes++
	settled = known
}
