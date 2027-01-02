// How a line about what somebody can't eat reads ("no nuts", "vegetarian", "eggs only baked"). Pure and
// free of app imports, so a self-hosted Buna's backend uses it too. The hosted backend knows far more
// ways of saying it; what counts as somebody's own words here counts as that there too.

const DIET = /^(?:vegetarian|vegan|pescatarian|halal|kosher)$/i

/** They can have it in part, or there is more to know: never put into "no …". */
const OWN_WORDS =
	/\b(?:only|just|but|except|besides|aside|apart|beyond|other than|although|though|unless|if|when|cooked|baked|raw|fine|ok|okay|can|eats?|sometimes|some|may|might|even|small|little|traces?|reacts?|severe(?:ly)?|anaphyla\w*|epi[- ]?pens?|allerg\w*|intoleran\w*)\b/i

/** What can follow "no allergies" and still name none. Whatever else follows does: "besides nuts", "though
 *  sesame makes her ill". */
const NONE_AT_ALL =
	"to speak of|to report|at all|whatsoever|of any kind|(?:that )?(?:we|i|you|they)(?:['’]re| are|['’]m| am)? (?:know(?: of| about)?|aware of)|as far as (?:we|i) know|so far|yet|here|in (?:the|our|my) (?:family|household)|for (?:me|us|him|her|them|anyone|now)|either|really|known|thanks|thank you"

/** "None", "no allergies", "no known food allergies", "no nut allergy": an answer, and no food. "No nuts
 *  allergy" is one: people write it for "no nuts, an allergy". */
const NOTHING = [
	/^(?:no|none|nope|nothing|nobody|no one|n\/a|all good|thanks|thank you)(?: (?:of (?:us|them)|really|at all|special|thanks|thank you))*$/i,
	new RegExp(
		`^no (?:(?:known|other|food|diagnosed) )*(?:allerg(?:y|ies)|intolerances?)(?: (?:${NONE_AT_ALL}))*[.!]*$`,
		"i",
	),
	/^no (?:tree )?[a-z]*[a-rt-z] (?:allerg(?:y|ies)|intolerances?)$/i,
]

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export const isDiet = (text: string) => DIET.test(text.trim())

export const saysNothing = (text: string) => NOTHING.some((each) => each.test(text.trim()))

/** The food in a line, the way it is tapped: "Nuts", "Vegetarian". Undefined for somebody's own words. */
export function foodOf(line: string): string | undefined {
	if (isDiet(line)) return capital(line)
	const food = /^no (.+)$/i.exec(line)?.[1]
	return food && !OWN_WORDS.test(food) ? capital(food) : undefined
}

/** A food the way it is said about somebody: "No nuts", but "Vegetarian" and "Eggs only baked". */
export const asRule = (food: string) =>
	isDiet(food) || OWN_WORDS.test(food) ? food : `No ${food.toLowerCase()}`

/** The same as a line of the notes: "no nuts", "vegetarian", "Eggs only baked". */
export const asLine = (food: string) =>
	isDiet(food) || asRule(food) !== food ? asRule(food).toLowerCase() : food
