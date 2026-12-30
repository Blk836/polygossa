package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;

class WritingMarksTest {

    private static String marked(String typed, String answer) {
        return show(typed, WritingMarks.between(typed, answer));
    }

    private static String show(String typed, List<WritingMarks.Mark> marks) {
        StringBuilder out = new StringBuilder(typed);
        for (WritingMarks.Mark m : marks.reversed()) {
            out.insert(m.end(), "]").insert(m.start(), "[");
        }
        return out.toString();
    }

    @Test
    void anAccentOrSpellingSlipMarksOnlyItsLetter() {
        assertThat(marked("Mon pere", "Mon père")).isEqualTo("Mon p[e]re");
        assertThat(marked("l'ecole", "l’école")).isEqualTo("l'[e]cole");
        assertThat(marked("des nourritires", "des nourritures")).isEqualTo("des nourrit[i]res");
        assertThat(marked("des nourrritures", "des nourritures")).isEqualTo("des nourr[r]itures");
        assertThat(marked("le francais", "le Français")).isEqualTo("le [f]ran[c]ais");
    }

    @Test
    void onlyAnAccentSaysWhichLetterToUse() {
        assertThat(WritingMarks.between("la probleme", "le problème")).containsExactly(
                new WritingMarks.Mark(0, 2, null), new WritingMarks.Mark(8, 9, "è"));
        assertThat(WritingMarks.between("le francais", "le Français")).containsExactly(
                new WritingMarks.Mark(3, 4, null), new WritingMarks.Mark(7, 8, "ç"));
        assertThat(WritingMarks.between("Ecole", "École")).containsExactly(new WritingMarks.Mark(0, 1, "É"));
        assertThat(WritingMarks.between("nourritires", "nourritures")).containsExactly(new WritingMarks.Mark(7, 8, null));
    }

    @Test
    void aMissingLetterMarksTheWholeWordAndSaysSo() {
        assertThat(marked("des norritures", "des nourritures")).isEqualTo("des [norritures]");
        assertThat(WritingMarks.between("plusiers", "plusieurs"))
                .containsExactly(new WritingMarks.Mark(0, 8, null, true));
        assertThat(WritingMarks.between("nourritires", "nourritures").getFirst().missingLetter()).isNull();
    }

    @Test
    void aWrongWordIsMarkedWholeAndNothingElse() {
        assertThat(marked("je suis allé au maison", "je suis allé à la maison")).isEqualTo("je suis allé [au] maison");
        assertThat(marked("nous parler", "nous parlons")).isEqualTo("nous [parler]");
        assertThat(marked("je suis allé", "je suis allée")).isEqualTo("je suis [allé]");
        assertThat(marked("la problème", "le problème")).isEqualTo("[la] problème");
        assertThat(marked("parler", "parlons")).isEqualTo("[parler]");
    }

    @Test
    void anExtraWordIsMarkedWhole() {
        assertThat(marked("je suis bien allée", "je suis allée")).isEqualTo("je suis [bien] allée");
        assertThat(marked("Mon père , dort", "Mon père dort")).isEqualTo("Mon père [,] dort");
    }

    @Test
    void aMissingWordMarksTheGapOnce() {
        assertThat(marked("et parlons", "et nous parlons")).isEqualTo("et[] parlons");
        assertThat(marked("et parlons", "et nous en parlons")).isEqualTo("et[] parlons");
        assertThat(marked("suis allée", "je suis allée")).isEqualTo("[]suis allée");
        assertThat(marked("je suis", "je suis allée")).isEqualTo("je suis[]");
        assertThat(marked("j'ai pensé", "j'y ai pensé")).isEqualTo("j'[]ai pensé");
    }

    @Test
    void severalMistakesAreEachMarked() {
        assertThat(marked("la pere est fatigué ici", "le père est fatigué ici")).isEqualTo("[la] p[e]re est fatigué ici");
    }

    @Test
    void nothingIsMarkedWhenItMatchesOrThereIsNothingToCompare() {
        assertThat(marked("ma sœur", "ma soeur")).isEqualTo("ma sœur");
        assertThat(WritingMarks.between("Mon père", null)).isEmpty();
        assertThat(WritingMarks.between("", "Mon père")).isEmpty();
    }

    @Test
    void aVeryDifferentRewordingIsNotComparable() {
        assertThat(WritingMarks.comparable("mes parents vont bientôt partir", "nous quittons la maison demain")).isFalse();
        assertThat(WritingMarks.comparable("je suis allé au maison", "je suis allé à la maison")).isTrue();
        assertThat(WritingMarks.comparable("la problèmes", "le problème")).isTrue();
    }
}
