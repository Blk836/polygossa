package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.writing.WordingTrial.Rated;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class WordingTrialTest {

    private static final String NEW_WORDING = "Judge by the new wording.";
    private static final String TEXT = "Je mange une pomme rouge. ".repeat(10);

    private OpenAiStub stub;

    @BeforeEach
    void start() throws Exception {
        stub = new OpenAiStub();
        stub.reply(grade("A2"));
        stub.replyWhen(NEW_WORDING, grade("B1"));
        stub.usage(1000, 1000);
    }

    @AfterEach
    void stop() {
        stub.close();
    }

    private static String grade(String level) {
        return "{\"rubric\":{\"grammar\":{\"score\":4},\"vocabulary\":{\"score\":3},\"coherence\":{\"score\":5}},"
                + "\"levelReason\":\"Reads like " + level + "\",\"level\":\"" + level + "\",\"corrections\":[]}";
    }

    private String report(List<Rated> texts, double limit) {
        WordingTrial trial = new WordingTrial(stub.baseUrl(), "k", limit, NEW_WORDING);
        trial.run(texts);
        return trial.report();
    }

    @Test
    void eachTextIsMarkedOnceWithEachWording() {
        String report = report(List.of(new Rated("one", "A2", TEXT), new Rated("two", "B1", TEXT),
                new Rated("three", "B1", TEXT)), 1);
        assertThat(stub.requests()).hasSize(6);
        assertThat(stub.requests()).filteredOn(r -> r.contains(NEW_WORDING)).hasSize(3)
                .allSatisfy(r -> assertThat(r).contains("wrote freely").doesNotContain("What writing at each level shows"));
        assertThat(stub.requests()).filteredOn(r -> r.contains("What writing at each level shows")).hasSize(3);
        assertThat(report).contains("| The app's | 1 of 3 | 3 of 3 | -0.7 |").contains("| The new one | 2 of 3 | 3 of 3 | +0.3 |")
                .contains("two: rated B1, the app's wording said A2: Reads like A2")
                .contains("one: rated A2, the new wording said B1: Reads like B1").doesNotContain("Stopped early");
    }

    @Test
    void itStopsBeforeTheLimit() {
        List<Rated> texts = IntStream.range(0, 40).mapToObj(i -> new Rated("t" + i, "A2", TEXT)).toList();
        String report = report(texts, 0.2);
        assertThat(report).contains("Stopped early");
        assertThat(stub.requests()).isNotEmpty();
        assertThat(stub.requests().size() * 0.006).isLessThanOrEqualTo(0.2);
    }

    @Test
    void aFailedMarkingIsCounted() {
        stub.replyWhen(NEW_WORDING, "not json");
        assertThat(report(List.of(new Rated("one", "A2", TEXT)), 1)).contains("| The app's | 1 of 1 |")
                .contains("| The new one | 0 of 0 |").contains("Failed: 1");
    }

    @Test
    void theLevelsTakeTurnsAndShortTextsAreLeftOut(@TempDir Path dir) throws Exception {
        String rows = Stream.of("a A1", "b A1", "c A1", "d B1", "e B1", "f A0").map(r -> r.split(" "))
                .map(r -> "{\"id\":\"" + r[0] + "\",\"level\":\"" + r[1] + "\",\"text\":\"" + TEXT + "\"}")
                .reduce((x, y) -> x + "," + y).orElseThrow();
        Path file = Files.writeString(dir.resolve("heldout.json"),
                "[" + rows + ",{\"id\":\"short\",\"level\":\"B1\",\"text\":\"Trop court.\"}]");
        List<Rated> chosen = WordingTrial.rated(file);
        assertThat(chosen).extracting(Rated::level).containsExactly("A1", "B1", "A1", "B1", "A1");
        assertThat(WordingTrial.rated(dir.resolve("missing.json"))).isEmpty();
    }

    @Test
    void itSaysWhatIsMissing(@TempDir Path dir) throws Exception {
        assertThat(WordingTrial.missing(null, List.of(new Rated("a", "A1", TEXT)), NEW_WORDING)).contains("OPENAI_API_KEY");
        assertThat(WordingTrial.missing("k", List.of(), NEW_WORDING)).contains("heldout.json");
        assertThat(WordingTrial.missing("k", List.of(new Rated("a", "A1", TEXT)), "")).contains("candidate.txt");
        assertThat(WordingTrial.missing("k", List.of(new Rated("a", "A1", TEXT)), NEW_WORDING)).isNull();
    }
}
