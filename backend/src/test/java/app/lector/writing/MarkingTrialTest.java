package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.writing.MarkingTrial.Known;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class MarkingTrialTest {

    private static final String GRADE = "{\"rubric\":{\"grammar\":{\"score\":4},\"vocabulary\":{\"score\":3},"
            + "\"coherence\":{\"score\":5}},\"levelReason\":\"Simple sentences\",\"level\":\"A2\","
            + "\"corrections\":[{\"original\":\"le pomme\",\"corrected\":\"la pomme\",\"explanation\":\"Gender\"}]}";
    private static final String WORDS = "You sort words";

    private final List<Known> texts = List.of(new Known("A2 apple", "A2", "Je mange le pomme. ".repeat(12)),
            new Known("B2 work", "B2", "Il travaille ici. ".repeat(15)));

    private OpenAiStub stub;

    @BeforeEach
    void start() throws Exception {
        stub = new OpenAiStub();
        stub.reply(GRADE);
        stub.replyWhen(WORDS, "{\"names\":[],\"foreign\":[],\"misspelt\":[\"maisson\",\"poireaux\"]}");
        stub.usage(1000, 2000);
    }

    @AfterEach
    void stop() {
        stub.close();
    }

    private String report(double limit) {
        MarkingTrial trial = new MarkingTrial(stub.baseUrl(), "k", limit);
        trial.run(texts);
        return trial.report(texts);
    }

    @Test
    void everyModelMarksEveryTextTwiceAsFreeWritingAndOnceAsAnA1Topic() {
        String report = report(1);
        List<String> markings = stub.requests().stream().filter(r -> !r.contains(WORDS)).toList();
        assertThat(markings).hasSize(18);
        assertThat(markings).filteredOn(r -> r.contains("wrote freely")).hasSize(12);
        assertThat(markings).filteredOn(r -> r.contains("topic set at CEFR A1")).hasSize(6);
        assertThat(report).contains("gpt-4.1", "gpt-6-luna", "gpt-6.1-terra")
                .contains("le pomme → la pomme").contains("Simple sentences").doesNotContain("Stopped early");
    }

    @Test
    void theReportSaysHowCloseEachModelCame() {
        assertThat(report(1)).contains("| gpt-6-luna | 2 of 4 | 2 of 4 | -1.0 | 2 of 2 | 2 of 2 |");
    }

    @Test
    void sortingWordsIsComparedBothWays() {
        assertThat(report(1)).contains("| gpt-6-luna | 1 of " + MarkingTrial.REAL_WORDS.size() + " | "
                + (MarkingTrial.NOT_WORDS.size() - 1) + " of " + MarkingTrial.NOT_WORDS.size() + " |");
        assertThat(stub.requests()).filteredOn(r -> r.contains(WORDS)).hasSize(3);
    }

    @Test
    void itStopsAtTheSpendingLimit() {
        assertThat(report(0.05)).contains("Stopped early");
        assertThat(stub.requests().size()).isLessThan(21);
    }

    @Test
    void aFailingModelIsReportedAndTheRestGoOn() {
        stub.failNext(400);
        stub.failNext(400);
        stub.failNext(400);
        stub.failNext(400);
        assertThat(report(1)).contains("Failed: The AI service is unavailable right now");
        assertThat(stub.requests()).hasSize(21);
    }

    @Test
    void theLevelIsReadFromTheFilesName(@TempDir Path dir) throws Exception {
        Files.writeString(dir.resolve("B1 internet.txt"), " Le texte. ");
        Files.writeString(dir.resolve("notes.txt"), "No level.");
        assertThat(MarkingTrial.known(dir)).containsExactly(new Known("B1 internet", "B1", "Le texte."));
        assertThat(MarkingTrial.known(dir.resolve("missing"))).isEmpty();
    }
}
