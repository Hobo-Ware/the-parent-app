package app.theparentapp.kids.ui.screens

import org.junit.Assert.assertEquals
import org.junit.Test

class SuggestionTextTest {
    @Test fun typedPartKeepsTheSuggestionsCasingAndTheRestIsTheCompletion() {
        assertEquals(SuggestionParts("Pep", "pa pig songs"), splitSuggestion("pep", "Peppa pig songs"))
    }

    @Test fun aSuggestionThatDoesNotStartWithTheTypedTextIsAllCompletion() {
        assertEquals(SuggestionParts("", "bluey full episodes"), splitSuggestion("pep", "bluey full episodes"))
    }

    @Test fun leadingSpacesInTheFieldAreIgnoredForTheSplit() {
        assertEquals(SuggestionParts("bl", "uey"), splitSuggestion("  bl", "bluey"))
    }

    @Test fun anEmptyFieldMakesTheWholeSuggestionBold() {
        assertEquals(SuggestionParts("", "bluey"), splitSuggestion("", "bluey"))
    }

    @Test fun ghostIsTheRestOfTheTopSuggestion() {
        assertEquals("pa pig songs", ghostText("pep", listOf("Peppa pig songs", "pepper")))
    }

    @Test fun ghostFollowsATrailingSpace() {
        assertEquals("pig", ghostText("peppa ", listOf("peppa pig")))
    }

    @Test fun noGhostWhenTheTopSuggestionDoesNotStartWithWhatWasTyped() {
        assertEquals("", ghostText("pep", listOf("bluey", "peppa")))
    }

    @Test fun noGhostWhenNothingWasTypedOrNothingIsSuggested() {
        assertEquals("", ghostText("", listOf("bluey")))
        assertEquals("", ghostText("   ", listOf("bluey")))
        assertEquals("", ghostText("bl", emptyList()))
    }

    @Test fun noGhostWhenTheTopSuggestionEqualsTheTypedText() {
        assertEquals("", ghostText("Bluey", listOf("bluey")))
    }

    @Test fun ghostNeverRewritesTheTypedCasing() {
        val typed = "PEP"
        assertEquals("PEPpa", typed + ghostText(typed, listOf("peppa")))
    }

    @Test fun nothingIsFetchedForABlankFieldAndOneLetterIsEnough() {
        assertEquals(null, suggestionDelayMs(""))
        assertEquals(null, suggestionDelayMs("  "))
        assertEquals(SUGGESTION_DEBOUNCE_MS, suggestionDelayMs("p"))
    }
}
