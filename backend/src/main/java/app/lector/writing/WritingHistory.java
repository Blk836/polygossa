package app.lector.writing;

import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Grade;
import app.lector.token.Language;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

public record WritingHistory(List<SkillName> skills, List<Card> pieces) {

    private static final int BEGINNING = 120;

    public record SkillName(String level, String name) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Card(Long id, String kind, Language language, String level, String topic, String skill, Boolean review,
                       Instant startedAt, String status, String begins, Integer points, Integer latestPoints,
                       Integer outOf, Boolean revised, Boolean passed, String readsLike,
                       Long writingSeconds) {}

    static WritingHistory of(PromptBank bank, WritingViews views, List<WritingTest> pieces) {
        return new WritingHistory(PromptBank.LEVELS.stream().flatMap(l -> bank.skills(l).stream())
                .map(s -> new SkillName(s.level(), s.name())).toList(),
                pieces.stream().filter(t -> !"draft".equals(WritingViews.status(t))).map(t -> card(views, t)).toList());
    }

    private record Marks(Integer first, Integer latest, Integer outOf, Boolean revised, Boolean passed, String level) {

        static final Marks NONE = new Marks(null, null, null, null, null, null);

        static Marks of(WritingViews views, WritingTest t) {
            Grade first = views.grade(t);
            if (first == null) {
                return NONE;
            }
            WritingImprovement improvement = views.improvement(t);
            boolean revised = improvement.remarked();
            Grade latest = revised ? improvement.revision().grade() : first;
            return new Marks(WritingGrader.points(first), WritingGrader.points(latest), WritingGrader.outOf(latest),
                    revised ? true : null,
                    t.getKind() == WritingKind.TOPIC ? WritingViews.passes(t, views.standing(t)) : null, latest.level());
        }
    }

    private static Card card(WritingViews views, WritingTest t) {
        boolean topic = t.getKind() == WritingKind.TOPIC;
        Marks marks = Marks.of(views, t);
        return new Card(t.getId(), t.getKind().name().toLowerCase(Locale.ROOT), t.getLanguage(), t.getLevel(),
                topic ? views.topicName(t) : t.getSituation(), topic ? views.skillName(t) : null,
                topic ? t.isReview() : null, t.getStartedAt(), WritingViews.status(t), beginning(t.getContent()),
                marks.first(), marks.latest(), marks.outOf(), marks.revised(), marks.passed(), marks.level(),
                t.getWritingSeconds());
    }

    private static String beginning(String content) {
        String text = content == null ? "" : content.strip().replaceAll("\\s+", " ");
        if (text.isEmpty()) {
            return null;
        }
        return text.substring(0, text.offsetByCodePoints(0, Math.min(BEGINNING, text.codePointCount(0, text.length()))));
    }
}
