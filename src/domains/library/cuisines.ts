// The cuisines of the Library's filter: each goes by one typical dish, found by a word in its name (cuisine-name.ts).
// Pure.

const words = (list: string) => new RegExp(`\\b(${list})\\b`, "i")

/**
 * Each dish (public/art/cuisine/<dish>.webp) and the words it answers to. The first that fits counts, so a narrower
 * name stands before the one it holds: "South American" before "American". A dish may stand twice for that. buna-native
 * has the same list (Cuisine.swift).
 */
export const DISHES: readonly (readonly [dish: string, words: RegExp])[] = [
	[
		"pizza",
		words(
			"italian|sicilian|neapolitan|tuscan|roman|sardinian|venetian|calabrian|ligurian|piedmontese|apulian",
		),
	],
	["nachos", words("tex mex|texan|southwestern|texmex")],
	["taco", words("mexican")],
	["sushi", words("japanese|okinawan")],
	["mapo-tofu", words("sichuan|sichuanese|szechuan|hunan|hunanese")],
	["gua-bao", words("taiwanese")],
	["steamer", words("chinese|cantonese|hong kong|shanghainese|fujianese|hakka|beijing")],
	["bibimbap", words("korean")],
	["tom-yum", words("thai")],
	["banh-mi", words("vietnamese")],
	["amok", words("cambodian|khmer")],
	["sticky-rice", words("laotian|lao")],
	["tumpeng", words("indonesian|balinese")],
	["halo-halo", words("filipino|philippine")],
	["chilli-crab", words("singaporean|singapore")],
	["bunny-chow", words("south african|southern african|cape malay")],
	["satay", words("malaysian|malay|nyonya|peranakan")],
	["dosa", words("south indian|keralan|kerala|tamil|andhra|chettinad|malabar")],
	["hopper", words("sri lankan")],
	["biryani", words("pakistani|bangladeshi|hyderabadi")],
	["momo", words("nepali|nepalese|tibetan|bhutanese|mongolian")],
	["cornbread", words("american indian")],
	[
		"coconut",
		words(
			"caribbean|west indian|jamaican|trinidadian|haitian|bahamian|barbadian|guyanese|belizean|surinamese",
		),
	],
	[
		"samosa",
		words(
			"indian|punjabi|bengali|gujarati|goan|south asian|kashmiri|rajasthani|mughlai|maharashtrian|sindhi|parsi",
		),
	],
	["paella", words("spanish|catalan|basque|andalusian|valencian|galician")],
	["pastel-de-nata", words("portuguese|macanese")],
	["croissant", words("french|provencal|alsatian|breton")],
	["waffle", words("belgian|flemish")],
	["fondue", words("swiss|alpine")],
	["schnitzel", words("austrian|viennese|tyrolean")],
	["pretzel", words("german|bavarian|pennsylvania dutch")],
	["stroopwafel", words("dutch")],
	["kolach", words("czech|slovak|bohemian")],
	["pierogi", words("polish|eastern european|slavic|silesian")],
	["pink-soup", words("lithuanian|latvian|estonian|baltic")],
	["soda-bread", words("irish")],
	["shortbread", words("scottish")],
	["pie", words("british|english|welsh|cornish|uk")],
	["smorrebrod", words("danish")],
	["cinnamon-bun", words("swedish|nordic|scandinavian|norwegian|finnish|icelandic|scandi")],
	["gyros", words("greek|cypriot|cretan")],
	["kebab", words("turkish|anatolian|ottoman")],
	["dolma", words("armenian|azerbaijani|kurdish|iraqi|azeri")],
	["hummus", words("lebanese|levantine|syrian|palestinian|jordanian")],
	["challah", words("jewish|ashkenazi|sephardic|sephardi")],
	["shakshuka", words("israeli")],
	["couscous", words("algerian|tunisian|libyan|north african|maghrebi")],
	["tagine", words("moroccan")],
	["dallah", words("saudi|emirati|yemeni|omani|qatari|kuwaiti|bahraini|arabian")],
	[
		"falafel",
		words(
			"middle eastern|egyptian|arabic|arab|middle east|near eastern|west asian|southwest asian",
		),
	],
	["saffron-rice", words("persian|iranian")],
	["plov", words("uzbek|central asian|kazakh|kyrgyz|uyghur|afghan|tajik|uighur|xinjiang")],
	["khachapuri", words("georgian")],
	["sarmale", words("romanian|moldovan|transylvanian")],
	[
		"burek",
		words("balkan|serbian|bulgarian|croatian|bosnian|macedonian|albanian|montenegrin|slovenian"),
	],
	["paprika", words("hungarian")],
	["borscht", words("ukrainian")],
	["blini", words("russian|belarusian")],
	["injera", words("ethiopian|eritrean|somali|sudanese")],
	[
		"ugali",
		words(
			"east african|kenyan|tanzanian|ugandan|rwandan|zimbabwean|zambian|mozambican|angolan|malawian",
		),
	],
	["cuban-sandwich", words("cuban")],
	["tostones", words("puerto rican|dominican")],
	["poke", words("hawaiian|polynesian|pacific islander|samoan|fijian|tahitian")],
	["crawfish", words("cajun|creole|louisiana")],
	["ceviche", words("peruvian|ecuadorian")],
	["feijoada", words("brazilian")],
	["arepa", words("venezuelan|colombian")],
	[
		"tamale",
		words("central american|guatemalan|salvadoran|honduran|nicaraguan|costa rican|panamanian"),
	],
	[
		"empanada",
		words(
			"latin|south american|argentinian|argentine|chilean|uruguayan|bolivian|latino|paraguayan",
		),
	],
	["poutine", words("canadian|quebecois")],
	["pavlova", words("australian|new zealand")],
	["noodles", words("south east asian|burmese|myanmar")],
	["rice-bowl", words("east asian|northeast asian")],
	["noodles", words("asian")],
	["olives", words("mediterranean|maltese|corsican")],
	["cheese", words("european")],
	[
		"cornbread",
		words("southern|soul food|african american|native american|appalachian|afro american"),
	],
	[
		"jollof",
		words("african|nigerian|ghanaian|senegalese|cameroonian|congolese|ivorian|malian|gambian"),
	],
	["burger", words("american|californian|midwestern|us|usa")],
]

/** The dish that stands for it, or none for one nobody cooks a picture of ("Fusion"). */
export const dishOf = (cuisine: string): string | undefined => {
	const plain = cuisine.normalize("NFD").replace(/\p{M}/gu, "")
	return DISHES.find(([, words]) => words.test(plain))?.[0]
}
