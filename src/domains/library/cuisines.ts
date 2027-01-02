// The cuisines of the Library's filter. A recipe's cuisine is free text, so "italian" and "Italian" are one
// cuisine, with one name; and it goes by one typical dish, found by a word in that name. Pure.

/** The one name of a cuisine, however a recipe writes it: "middle-eastern" is Middle Eastern. */
export const cuisineName = (written: string): string =>
	written
		.trim()
		.replace(/[\s-]+/g, " ")
		.replace(/(^|[ /])\p{Ll}/gu, (start) => start.toLocaleUpperCase())

const words = (list: string) => new RegExp(`\\b(${list})\\b`, "i")

/** Each dish (public/art/cuisine/<dish>.webp) and the words it answers to. The first that fits counts. */
export const DISHES: readonly (readonly [dish: string, words: RegExp])[] = [
	["pizza", words("italian|sicilian|neapolitan|tuscan|roman")],
	["taco", words("mexican|tex mex")],
	["sushi", words("japanese")],
	["steamer", words("chinese|cantonese|sichuan|szechuan|taiwanese|hong kong")],
	["bibimbap", words("korean")],
	["tom-yum", words("thai")],
	["banh-mi", words("vietnamese")],
	["tumpeng", words("indonesian|balinese")],
	["satay", words("malaysian|malay|singaporean")],
	["samosa", words("indian|punjabi|pakistani|bangladeshi|sri lankan|nepali|nepalese")],
	["paella", words("spanish|catalan|basque")],
	["pastel-de-nata", words("portuguese")],
	["croissant", words("french|provencal")],
	["pretzel", words("german|bavarian|austrian")],
	["pie", words("british|english|scottish|irish|welsh")],
	["cinnamon-bun", words("swedish|nordic|scandinavian|danish|norwegian|finnish|icelandic")],
	["gyros", words("greek|cypriot")],
	["kebab", words("turkish")],
	["hummus", words("lebanese|levantine|syrian|palestinian|jordanian")],
	["shakshuka", words("israeli|jewish|tunisian|north african")],
	["tagine", words("moroccan|algerian")],
	["falafel", words("middle eastern|egyptian|arabic|arab")],
	["saffron-rice", words("persian|iranian")],
	["plov", words("uzbek|central asian|kazakh|afghan|tajik")],
	["khachapuri", words("georgian")],
	["sarmale", words("romanian|moldovan|balkan|serbian|bulgarian|croatian|bosnian")],
	["paprika", words("hungarian")],
	["borscht", words("ukrainian")],
	["blini", words("russian")],
	["jollof", words("(?<!south )african|nigerian|ghanaian|senegalese")],
	["coconut", words("caribbean|jamaican|cuban|hawaiian|polynesian")],
	["ceviche", words("peruvian|ecuadorian")],
	["empanada", words("latin american|south american|argentinian|argentine|chilean|colombian")],
	["burger", words("american|cajun|creole")],
	["olives", words("mediterranean")],
	["noodles", words("asian")],
]

/** The dish that stands for it, or none for one nobody cooks a picture of ("Fusion"). */
export const dishOf = (cuisine: string): string | undefined => {
	const plain = cuisine.normalize("NFD").replace(/\p{M}/gu, "")
	return DISHES.find(([, words]) => words.test(plain))?.[0]
}
