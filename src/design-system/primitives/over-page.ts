// Where a sheet, a menu or a popover is drawn: beside the app, not inside the row that opened it.
// UI SDK draws a popup in place by default, and in place it takes the row's CSS with it (a card's
// `select-none`, a list's divider rules). Focus, Escape and stacking still follow the React tree.
export const overPage = () => (typeof document === "undefined" ? undefined : document.body)
