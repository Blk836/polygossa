package app.lector.writing;

import app.lector.ai.WritingCoach.Suggestion;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Grade;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public record WritingImprovement(Map<String, List<Suggestion>> suggestions, String draft, Revision revision,
                                 Grade best) {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Revision(String content, int wordCount, Instant at, Grade grade, String error) {}

    static WritingImprovement none() {
        return new WritingImprovement(Map.of(), null, null, null);
    }

    WritingImprovement suggested(Map<String, List<Suggestion>> more) {
        Map<String, List<Suggestion>> all = new LinkedHashMap<>(suggestions);
        all.putAll(more);
        return new WritingImprovement(all, draft, revision, best);
    }

    WritingImprovement drafted(String text) {
        return new WritingImprovement(suggestions, text, revision, best);
    }

    WritingImprovement revised(Revision latest) {
        return new WritingImprovement(suggestions, null, latest, best);
    }

    WritingImprovement marked(Revision latest, boolean passes) {
        boolean better = passes && (best == null || WritingGrader.points(latest.grade()) > WritingGrader.points(best));
        return new WritingImprovement(suggestions, draft, latest, better ? latest.grade() : best);
    }
}
