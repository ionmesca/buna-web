// What the Library's URL holds (the route validates it): the view, the search, an open sheet, the
// import under review.
export interface LibrarySearch {
	view?: "grid" | "list"
	q?: string
	sheet?: "import" | "collection"
	review?: string
}
