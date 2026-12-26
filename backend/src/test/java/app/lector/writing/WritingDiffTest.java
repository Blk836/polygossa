package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class WritingDiffTest {

    @Test
    void namesTheFirstWordThatDiffers() {
        assertThat(WritingDiff.hint("aux Étas-Unis", "aux États-Unis")).isEqualTo("“Étas-Unis” should be “États-Unis”.");
        assertThat(WritingDiff.hint("j'y suis allée", "je suis allée")).isEqualTo("“j'y” should be “je”.");
    }

    @Test
    void namesAMissingOrExtraWord() {
        assertThat(WritingDiff.hint("je suis", "je suis allée")).isEqualTo("“allée” is missing.");
        assertThat(WritingDiff.hint("je suis bien allée", "je suis allée")).isEqualTo("“bien” shouldn't be there.");
    }

    @Test
    void aWrongLetterOrAccentIsASlip() {
        assertThat(WritingDiff.slip("Il y a des norritures - les pommes", "Il y a des nourritures : les pommes"))
                .isEqualTo("Nearly: check the spelling of “norritures”.");
        assertThat(WritingDiff.slip("la majorite du temps", "la majorité du temps"))
                .isEqualTo("Nearly: check the accents on “majorite”.");
        assertThat(WritingDiff.slip("a distance", "à distance")).isEqualTo("Nearly: check the accents on “a”.");
    }

    @Test
    void anotherFormOrWordIsNotASlip() {
        assertThat(WritingDiff.slip("je mange", "j'ai mangé")).isNull();
        assertThat(WritingDiff.slip("je suis allé", "je suis allée")).isNull();
        assertThat(WritingDiff.slip("elles mangent", "elle mange")).isNull();
        assertThat(WritingDiff.slip("Des oeufs", "des œufs")).isNull();
        assertThat(WritingDiff.slip("un plat", "un repas")).isNull();
        assertThat(WritingDiff.slip("je suis là", "je suis là.")).isNull();
    }
}
