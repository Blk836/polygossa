package app.lector.token;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.Test;

class ElisionsTest {

    @ParameterizedTest
    @CsvSource({
            "l'écriture, écriture",
            "d'écriture, écriture",
            "L'Écriture, écriture",
            "d’eau, eau",
            "j'aime, aime",
            "n'aime, aime",
            "qu'elle, elle",
            "jusqu'ici, ici",
            "lorsqu'il, il",
            "puisqu'on, on",
            "quoiqu'il, il",
            "l'après-midi, après-midi",
            "qu'aujourd'hui, aujourd'hui"
    })
    void anElidedArticlePrepositionOrConjunctionLinksToTheWordAfterIt(String form, String base) {
        assertThat(TokenizationService.normalize(form, Language.FR)).isEqualTo(base);
    }

    @ParameterizedTest
    @ValueSource(strings = {"m'attendais", "t'attendais", "s'attendait", "c'est", "c'était",
            "d'accord", "d'abord", "d'ailleurs", "d'habitude", "d'ici", "d'après", "d'autant", "d'avance",
            "l'on", "n'importe", "qu'est-ce", "jusqu'à",
            "aujourd'hui", "quelqu'un", "presqu'île", "y'a", "let's", "mcdonald's", "l'", "d'-"})
    void otherWordsWithAnApostropheStayWhole(String word) {
        assertThat(TokenizationService.normalize(word, Language.FR)).isEqualTo(word);
    }

    @Test
    void aSetPhraseKeepsItsCurlyApostropheNormalised() {
        assertThat(TokenizationService.normalize("D’accord", Language.FR)).isEqualTo("d'accord");
    }

    @Test
    void phrasesAreNotSplit() {
        assertThat(TokenizationService.normalize("l'homme est là", Language.FR)).isEqualTo("l'homme est là");
        assertThat(TokenizationService.phraseForm("l'homme", Language.FR)).isEqualTo("l'homme");
    }

    @ParameterizedTest
    @CsvSource({"EN, l'amour", "DE, gibt's", "ES, l'amour", "PT, d'água"})
    void otherLanguagesAreUnchanged(Language language, String word) {
        assertThat(TokenizationService.normalize(word, language)).isEqualTo(word);
    }

    @Test
    void tokensOfAFrenchTextCarryTheBaseWord() {
        assertThat(TokenizationService.finish(Language.FR,
                SpaceDelimitedTokenizer.tokenize(Language.FR, "Un atelier d'écriture.")).stream().filter(Token::word)
                .map(Token::normalized)).containsExactly("un", "atelier", "écriture");
    }

    @ParameterizedTest
    @CsvSource({
            "d'écriture, écriture, écriture",
            "L'Écriture, écriture, Écriture",
            "d’eau, eau, eau",
            "écriture, écriture, écriture",
            "c'est, c'est, c'est"
    })
    void theShownFormDropsTheElision(String surface, String key, String shown) {
        assertThat(Elisions.shown(surface, key)).isEqualTo(shown);
    }
}
