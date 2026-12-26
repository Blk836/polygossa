package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Earlier;
import app.lector.token.Language;
import app.lector.writing.MarkingTrial.Text;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class MarkingTrialTest {

    private static final String GRADE = "{\"rubric\":{\"grammar\":{\"score\":4},\"vocabulary\":{\"score\":3},"
            + "\"coherence\":{\"score\":5}},\"level\":\"A2\",\"corrections\":[{\"original\":\"le pomme\","
            + "\"corrected\":\"la pomme\",\"explanation\":\"Gender\"}]}";

    private final WritingTest piece = WritingTest.free(null, Language.FR, 3, Instant.EPOCH);
    private final List<Text> texts = List.of(new Text("First try", piece, "Je mange le pomme.", null),
            new Text("Revision", piece, "Je mange le pomme ici.",
                    new Earlier("Je mange.", List.of(new Correction("a", "le pomme", "")))));

    private OpenAiStub stub;

    @BeforeEach
    void start() throws Exception {
        stub = new OpenAiStub();
        stub.reply(GRADE);
        stub.usage(1000, 2000);
    }

    @AfterEach
    void stop() {
        stub.close();
    }

    @Test
    void everyModelMarksEveryTextTwice() {
        MarkingTrial trial = new MarkingTrial(stub.baseUrl(), "k", 0.50);
        trial.run(texts);
        assertThat(stub.requests()).hasSize(12);
        assertThat(stub.requests()).filteredOn(r -> r.contains("last version")).hasSize(6);
        String report = trial.report(texts);
        assertThat(report).contains("gpt-4.1", "gpt-6-luna", "gpt-6.1-terra", "Je mange le pomme ici.")
                .contains("le pomme → la pomme").contains("4/3/5 = 12").contains("1.80 cents").contains("0.11 cents")
                .contains("1.10 cents").doesNotContain("Stopped early");
    }

    @Test
    void itStopsAtTheSpendingLimit() {
        MarkingTrial trial = new MarkingTrial(stub.baseUrl(), "k", 0.03);
        trial.run(texts);
        assertThat(stub.requests().size()).isLessThan(12);
        assertThat(trial.report(texts)).contains("Stopped early");
    }

    @Test
    void aFailingModelIsReportedAndTheRestGoOn() {
        stub.failNext(400);
        MarkingTrial trial = new MarkingTrial(stub.baseUrl(), "k", 0.50);
        trial.run(texts);
        assertThat(stub.requests()).hasSize(12);
        assertThat(trial.report(texts)).contains("Failed: The AI service is unavailable right now");
    }
}
