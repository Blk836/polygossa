package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class WritingDiffTest {

    @Test
    void theLigatureAndSpacingDontMakeADifference() {
        assertThat(WritingDiff.same("ma  soeur", "ma sœur")).isTrue();
        assertThat(WritingDiff.same("l'école ", "l’école")).isTrue();
        assertThat(WritingDiff.same("ma sour", "ma sœur")).isFalse();
        assertThat(WritingDiff.same("l'ecole", "l’école")).isFalse();
    }

    @Test
    void accentsAreForgivenOnlyWhenTheMistakeWasSomethingElse() {
        assertThat(WritingDiff.rightButForAccents("etait belle", "était belle", "etait beau")).isTrue();
        assertThat(WritingDiff.rightButForAccents("etait beau", "était belle", "etait beau")).isFalse();
        assertThat(WritingDiff.rightButForAccents("visite", "visité", "visite")).isFalse();
    }

    @Test
    void aWrongLetterOrAccentIsASlip() {
        assertThat(WritingDiff.slips("Il y a des norritures - les pommes", "Il y a des nourritures : les pommes")).isTrue();
        assertThat(WritingDiff.slips("la majorite du temps", "la majorité du temps")).isTrue();
        assertThat(WritingDiff.slips("a distance", "à distance")).isTrue();
    }

    @Test
    void anotherFormOrWordIsNotASlip() {
        assertThat(WritingDiff.slips("je mange", "j'ai mangé")).isFalse();
        assertThat(WritingDiff.slips("je suis allé", "je suis allée")).isFalse();
        assertThat(WritingDiff.slips("elles mangent", "elle mange")).isFalse();
        assertThat(WritingDiff.slips("Des oeufs", "des œufs")).isFalse();
        assertThat(WritingDiff.slips("un plat", "un repas")).isFalse();
        assertThat(WritingDiff.slips("je suis là", "je suis là.")).isFalse();
    }
}
