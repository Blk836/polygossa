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
}
