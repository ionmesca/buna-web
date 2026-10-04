// Chat's motion (scout motion.md §4.9, §4.11), as class lists over the design-system tokens. A new
// card fades and rises once as it is inserted (@starting-style), so a row that only changes never
// replays it; reduced motion keeps the fade and drops the rise (the tokens shorten it to 150 ms).
export const ENTER = [
	"transition-[opacity,translate] duration-(--dur-cross-off) ease-out",
	"starting:translate-y-(--rise-sm) starting:opacity-0 motion-reduce:starting:translate-y-0",
].join(" ")
