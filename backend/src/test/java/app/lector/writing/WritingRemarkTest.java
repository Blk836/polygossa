package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Earlier;
import app.lector.ai.WritingGrader.Grade;
import app.lector.ai.WritingGrader.Tip;
import java.util.List;
import org.junit.jupiter.api.Test;

class WritingRemarkTest {

    private static final Correction HOT = new Correction("Il fait tres [hot].", "Il fait très chaud.", "Accent");

    private static Correction mistake(String original) {
        return new Correction(original, "autre", "Why");
    }

    private static Grade settled(String text, Earlier earlier, String... originals) {
        Grade g = new Grade(60, "A1", List.of(), java.util.Arrays.stream(originals).map(WritingRemarkTest::mistake)
                .toList(), text, "", List.of(new Tip("a", "b", "c")));
        return WritingRemark.settle(g, text, earlier);
    }

    @Test
    void wordingTheAiGaveBecomesATip() {
        Grade g = settled("C’est l’été. Il fait très  chaud parfois.", new Earlier("x", List.of(HOT)),
                "Il fait très  chaud", "très  chaud");
        assertThat(g.corrections()).isEmpty();
        assertThat(g.tips()).containsExactly(new Tip("a", "b", "c"), new Tip("Il fait très  chaud", "autre", "Why"),
                new Tip("très  chaud", "autre", "Why"));
    }

    @Test
    void theTipBelongsToThePartItsKindOfMistakeIsAbout() {
        assertThat(partOf("Word choice")).isEqualTo("vocabulary");
        assertThat(partOf("Verb form")).isEqualTo("grammar");
        assertThat(partOf(null)).isNull();
    }

    private static String partOf(String kind) {
        Grade g = new Grade(60, "A1", List.of(), List.of(new Correction("très chaud", "autre", "Why", null, kind)),
                "", "", List.of());
        return WritingRemark.settle(g, "Il fait très chaud.", new Earlier("x", List.of(HOT))).tips().getFirst().part();
    }

    @Test
    void changedWordingOrAWiderMistakeStaysAMistake() {
        Earlier earlier = new Earlier("x", List.of(HOT));
        assertThat(settled("Il fait tres chaud.", earlier, "tres chaud").corrections()).hasSize(1);
        assertThat(settled("Je dis. Il fait très chaud avec eau.", earlier, "très chaud avec eau")
                .corrections()).hasSize(1);
    }

    @Test
    void wordsThatAlsoStandElsewhereStayAMistake() {
        assertThat(settled("Il fait très chaud. Il est très chaud.", new Earlier("x", List.of(HOT)), "très chaud")
                .corrections()).hasSize(1);
        assertThat(settled("Je vais à Paris.", new Earlier("x", List.of(mistakeTo("à"))), "à").corrections()).hasSize(1);
    }

    private static Correction mistakeTo(String corrected) {
        return new Correction("o", corrected, "");
    }

    @Test
    void anOverlookedMistakeInUnchangedWordsIsMarkedAsMissed() {
        Earlier earlier = new Earlier("Aussi, le goût est bon. Je mange du pain.", List.of());
        Grade g = settled("Aussi, le goût est bon. Je mange le pain.", earlier, "Aussi, le goût", "mange le pain");
        assertThat(g.corrections()).extracting(Correction::missed).containsExactly(true, null);
    }

    @Test
    void theNeighbouringWordsMustBeUnchangedToo() {
        Earlier earlier = new Earlier("Je mange le pain.", List.of());
        assertThat(settled("Je mange le pomme.", earlier, "le").corrections().getFirst().missed()).isNull();
        assertThat(settled("Je mange le pain ici.", earlier, "le").corrections().getFirst().missed()).isTrue();
    }

    @Test
    void aMistakeIWasToldAboutAndLeftIsNotMissed() {
        Earlier earlier = new Earlier("Je mange le pomme.", List.of(new Correction("le pomme", "la pomme", "Gender")));
        assertThat(settled("Je mange le pomme ici.", earlier, "le pomme").corrections().getFirst().missed()).isNull();
    }

    @Test
    void aMistakeNotFoundInTheTextIsLeftAsItIs() {
        assertThat(settled("Rien.", new Earlier("Rien.", List.of(HOT)), "ailleurs").corrections())
                .containsExactly(mistake("ailleurs"));
    }

    @Test
    void aRevisionFullOfContradictionsKeepsOnlyItsRealMistakes() {
        Earlier earlier = new Earlier("La saison que je n'aime pas le plus est les vacances. Il fait très chaud. "
                + "Aussi, le soleil n'est pas agréable, c'est très fort.", List.of(
                new Correction("Il fait tres [hot].", "Il fait très chaud.", ""),
                new Correction("je n'aime pas le plus est les vacances",
                        "je n'aime pas le plus, ce sont les vacances", "")));
        Grade g = settled("La saison que je n'aime pas le plus, ce sont les vacances. Aussi, la mer est froide. Il fait "
                + "très chaud. Aussi, le soleil n'est pas agréable, c'est très fort. J'aime les villes, surtout "
                + "celles-qui ont un parc.", earlier, "je n'aime pas le plus", "Aussi, la mer est froide.",
                "Il fait très chaud.", "Aussi, le soleil n'est pas agréable, c'est très fort.", "celles-qui");
        assertThat(g.tips()).extracting(Tip::original)
                .containsExactly("a", "je n'aime pas le plus", "Il fait très chaud.");
        assertThat(g.corrections()).extracting(Correction::original).containsExactly("Aussi, la mer est froide.",
                "Aussi, le soleil n'est pas agréable, c'est très fort.", "celles-qui");
        assertThat(g.corrections()).extracting(Correction::missed).containsExactly(null, true, null);
    }
}
