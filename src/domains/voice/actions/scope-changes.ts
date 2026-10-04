// A Talk belongs to the scope it was pressed in (whole-release review P2). The first Talk loads the
// handler's code; a household switch or a sign-out meanwhile must not let that run open the mic in
// the next scope. room.ts counts each scope change; the action notes the count when it is pressed
// (when the runner asks for its code) and the handler gives up quietly if it moved. Up front with
// the action metadata, so the count is there before the voice room loads.

let changes = 0

/** How many times voice's scope has changed on this page. */
export const scopeChanges = (): number => changes

/** room.ts, when the person or their household changes. */
export function countScopeChange(): void {
	changes += 1
}
