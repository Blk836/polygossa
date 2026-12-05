package app.lector.writing;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

public final class WritingTopicMap {

    public record Entry(Long pieceId, String promptId, String level, Integer points, Integer outOf, Boolean pass,
                        boolean review) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record TopicView(String id, String situation, String status, Integer points, Integer outOf, Long pieceId,
                            Boolean review) {}

    public record SkillView(String key, String name, int passed, int needed, List<TopicView> topics) {}

    public record LevelView(String level, String status, List<SkillView> skills) {}

    public record MapView(String level, List<LevelView> levels) {}

    private WritingTopicMap() {}

    public static MapView build(PromptBank bank, List<Entry> oldestFirst) {
        List<WritingLadder.Piece> pieces = oldestFirst.stream()
                .map(e -> new WritingLadder.Piece(e.promptId(), e.level(), e.pass(), e.review())).toList();
        WritingLadder.Position position = WritingLadder.position(bank, pieces);
        int current = PromptBank.LEVELS.indexOf(position.level());
        List<LevelView> levels = PromptBank.LEVELS.stream().map(level -> {
            int i = PromptBank.LEVELS.indexOf(level);
            String status = i < current || i == current && position.top() ? "done" : i == current ? "current" : "locked";
            List<SkillView> skills = WritingLadder.progress(bank, pieces, level).stream()
                    .map(p -> new SkillView(p.key(), p.name(), p.passed(), p.needed(),
                            bank.topics(level, p.key()).stream().map(t -> topic(t, oldestFirst)).toList()))
                    .toList();
            return new LevelView(level, status, skills);
        }).toList();
        return new MapView(position.level(), levels);
    }

    private static TopicView topic(PromptBank.Prompt t, List<Entry> entries) {
        Optional<Entry> best = entries.stream()
                .filter(e -> Objects.equals(e.promptId(), t.id()) && t.level().equals(e.level()))
                .reduce((a, b) -> score(b) >= score(a) ? b : a);
        if (best.isEmpty()) {
            return new TopicView(t.id(), t.situation(), "not_tried", null, null, null, null);
        }
        Entry e = best.get();
        String status = Boolean.TRUE.equals(e.pass()) ? "passed" : "tried";
        return new TopicView(t.id(), t.situation(), status, e.points(), e.outOf(), e.pieceId(), e.review());
    }

    private static int score(Entry e) {
        int points = e.points() == null ? -1 : e.points();
        return Boolean.TRUE.equals(e.pass()) ? 100 + points : points;
    }
}
