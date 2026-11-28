package app.theparentapp.kids.youtube

/** Hides known-bad search results and queries. It only removes; access still needs a parent's approval. */
object Blocklist {
    private val phrases = listOf(
        "elsagate", "spiderman elsa", "elsa spiderman", "elsa pregnant", "spiderman pregnant",
        "huggy wuggy", "poppy playtime", "kissy missy", "mommy long legs", "catnap", "smiling critters",
        "skibidi", "momo challenge", "creepypasta", "siren head", "cartoon cat", "slenderman", "slender man",
        "five nights at freddy", "fnaf", "garten of banban", "rainbow friends horror", "backrooms",
        "jumpscare", "jump scare", "scary", "horror", "haunted", "ghost hunting", "paranormal", "ouija",
        "demon", "satan", "exorcism", "possessed", "creepy", "nightmare", "serial killer", "true crime",
        "murder", "killer", "gore", "blood", "zombie apocalypse", "dead body", "autopsy", "suicide", "self harm",
        "nsfw", "18+", "adults only", "sexy", "twerk", "bikini", "lingerie", "onlyfans", "strip",
        "kissing prank", "boyfriend", "girlfriend", "dating", "crush prank", "hot girl", "thirst trap",
        "prank gone wrong", "gone wrong", "gone sexual", "24 hour overnight challenge", "last to leave",
        "drunk", "vape", "weed", "drugs", "alcohol", "beer", "cigarette",
        "gun", "guns", "shooting", "sniper", "war footage", "fight compilation", "street fight", "knife",
        "mukbang", "asmr eating", "pimple", "popping", "cyst",
        "gacha life heat", "gacha heat", "gacha life 18", "vore", "inflation", "feet",
        "challenge gone wrong", "roast", "diss track", "f word", "swearing", "uncensored",
        "andrew tate", "sigma male", "alpha male", "rizz", "mewing", "looksmaxxing",
        "conspiracy", "flat earth", "illuminati",
    )

    private val wordPattern = phrases
        .map { Regex.escape(it) }
        .joinToString("|", prefix = "(?<![a-z0-9])(", postfix = ")(?![a-z0-9])")
        .toRegex(RegexOption.IGNORE_CASE)

    fun isBlocked(vararg texts: String?): Boolean =
        texts.any { text -> text != null && wordPattern.containsMatchIn(normalize(text)) }

    private fun normalize(text: String): String =
        text.lowercase()
            .replace('0', 'o').replace('1', 'i').replace('3', 'e').replace('4', 'a').replace('@', 'a')
            .replace(Regex("[_*.\\-]+"), " ")
}
