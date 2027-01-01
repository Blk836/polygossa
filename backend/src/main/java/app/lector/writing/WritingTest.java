package app.lector.writing;

import app.lector.token.Language;
import app.lector.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import org.hibernate.annotations.DynamicUpdate;

@Entity
@Table(name = "writing_tests")
@DynamicUpdate
public class WritingTest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Language language;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 8)
    private WritingKind kind;

    @Column(length = 2)
    private String level;

    @Column(length = 16)
    private String promptId;

    @Column(columnDefinition = "text")
    private String situation;

    private int minimum;

    @Column(nullable = false)
    private Instant startedAt;

    private Instant deadline;

    @Column(columnDefinition = "text")
    private String content;

    private int wordCount;

    private Instant submittedAt;

    @Column(columnDefinition = "text")
    private String gradeJson;

    private String gradeError;

    private String gradeModel;

    private String gradePromptVersion;

    @Column(columnDefinition = "text")
    private String fixesJson;

    private Instant finishedAt;

    @Column(columnDefinition = "text")
    private String audioJson;

    private Long writingSeconds;

    private boolean review;

    private boolean strengthening;

    @Column(columnDefinition = "text")
    private String improveJson;

    protected WritingTest() {}

    private WritingTest(User user, Language language, WritingKind kind, int minimum, Instant startedAt) {
        this.user = user;
        this.language = language;
        this.kind = kind;
        this.minimum = minimum;
        this.startedAt = startedAt;
    }

    public static WritingTest free(User user, Language language, int minimum, Instant startedAt) {
        return new WritingTest(user, language, WritingKind.FREE, minimum, startedAt);
    }

    public static WritingTest topic(User user, Language language, PromptBank.Prompt prompt, int minimum,
                                    Instant startedAt) {
        return topic(user, language, prompt, minimum, startedAt, false);
    }

    public static WritingTest topic(User user, Language language, PromptBank.Prompt prompt, int minimum,
                                    Instant startedAt, boolean review) {
        WritingTest t = new WritingTest(user, language, WritingKind.TOPIC, minimum, startedAt);
        t.review = review;
        t.level = prompt.level();
        t.promptId = prompt.id();
        t.situation = prompt.situation();
        return t;
    }

    public Long getId() { return id; }
    public WritingKind getKind() { return kind; }
    public String getFixesJson() { return fixesJson; }
    public Instant getFinishedAt() { return finishedAt; }
    public String getAudioJson() { return audioJson; }
    public String getImproveJson() { return improveJson; }
    public boolean isReview() { return review; }
    public User getUser() { return user; }
    public Language getLanguage() { return language; }
    public String getLevel() { return level; }
    public String getPromptId() { return promptId; }
    public String getSituation() { return situation; }
    public int getMinimum() { return minimum; }
    public Instant getStartedAt() { return startedAt; }
    public Long getWritingSeconds() { return writingSeconds; }
    public Instant getDeadline() { return deadline; }
    public String getContent() { return content; }
    public int getWordCount() { return wordCount; }
    public Instant getSubmittedAt() { return submittedAt; }
    public String getGradeJson() { return gradeJson; }
    public String getGradeError() { return gradeError; }
    public String getGradeModel() { return gradeModel; }
    public String getGradePromptVersion() { return gradePromptVersion; }

    public void audio(String audioJson) {
        this.audioJson = audioJson;
    }

    void addWritingTime(long seconds) {
        if (seconds > 0) {
            writingSeconds = (writingSeconds == null ? 0 : writingSeconds) + seconds;
        }
    }

    public void saveDraft(String content) {
        this.content = content;
    }

    public void corrected(String fixesJson) {
        this.fixesJson = fixesJson;
    }

    public void allCorrected(boolean missed, Instant at) {
        if (missed) {
            this.strengthening = true;
        } else {
            finish(at);
        }
    }

    public boolean awaitsRevision() {
        return strengthening && finishedAt == null;
    }

    public void improve(String improveJson) {
        this.improveJson = improveJson;
    }

    public void finish(Instant at) {
        this.finishedAt = at;
    }

    public void handIn(String content, int wordCount, Instant at) {
        this.content = content;
        this.wordCount = wordCount;
        this.submittedAt = at;
    }

    public void graded(String gradeJson, String model, String promptVersion) {
        this.gradeJson = gradeJson;
        this.gradeModel = model;
        this.gradePromptVersion = promptVersion;
        this.gradeError = null;
    }

    public void gradingFailed(String error) {
        this.gradeError = error;
    }
}
