package app.lector.writing;

import app.lector.ai.WritingCoach.Suggestion;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Grade;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

public record WritingImprovement(Map<String, List<Suggestion>> suggestions, String draft, Revision revision,
                                 Grade best, Instant about) {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Revision(String content, int wordCount, Instant at, Grade grade, String error) {}

    static WritingImprovement none() {
        return new WritingImprovement(Map.of(), null, null, null, null);
    }

    WritingImprovement suggested(Map<String, List<Suggestion>> more) {
        Map<String, List<Suggestion>> all = new LinkedHashMap<>(current());
        all.putAll(more);
        return new WritingImprovement(all, draft, revision, best, markedAt());
    }

    WritingImprovement drafted(String text) {
        return new WritingImprovement(suggestions, text, revision, best, about);
    }

    WritingImprovement revised(Revision latest) {
        return new WritingImprovement(suggestions, null, latest, best, about);
    }

    WritingImprovement marked(Revision latest, boolean passes) {
        boolean better = passes && (best == null || WritingGrader.points(latest.grade()) > WritingGrader.points(best));
        return new WritingImprovement(suggestions, draft, latest, better ? latest.grade() : best, about);
    }

    boolean remarked() {
        return revision != null && revision.grade() != null;
    }

    Map<String, List<Suggestion>> current() {
        return Objects.equals(about, markedAt()) ? suggestions : Map.of();
    }

    private Instant markedAt() {
        return remarked() ? revision.at() : null;
    }
}
