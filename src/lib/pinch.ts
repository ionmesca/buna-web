/** Two fingers have made the page larger: less of its width is on screen than it has. Not its scale, which
 *  Safari's own larger text (150%) sets too, and not its height, which the keyboard takes from as well. */
export function pinched(): boolean {
	const view = window.visualViewport
	return view !== null && view.width < document.documentElement.clientWidth - 1
}
