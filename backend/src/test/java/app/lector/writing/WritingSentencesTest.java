package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class WritingSentencesTest {

    @Test
    void splitsAfterEndPunctuationKeepingFrenchSpacing() {
        assertThat(WritingSentences.split("Bonjour. Je m'appelle Blake ! Ça va ?\nOui... Merci"))
                .containsExactly("Bonjour.", "Je m'appelle Blake !", "Ça va ?", "Oui...", "Merci");
    }

    @Test
    void keepsClosingQuotesWithTheirSentence() {
        assertThat(WritingSentences.split("Il a dit « oui. » Puis il est parti."))
                .containsExactly("Il a dit « oui. »", "Puis il est parti.");
    }

    @Test
    void ignoresBlankTextAndLineBreaks() {
        assertThat(WritingSentences.split("  \n ")).isEmpty();
        assertThat(WritingSentences.split("Un\n\nDeux")).containsExactly("Un", "Deux");
    }
}
