/** "milk", "milk and eggs", "milk, eggs and gluten". */
export const listed = (items: readonly string[]) =>
	items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`
