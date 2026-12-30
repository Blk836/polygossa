package app.lector.writing;

import app.lector.ai.WritingCoach.Suggestion;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Earlier;
import app.lector.ai.WritingGrader.Grade;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

public record WritingImprovement(Map<String, List<Suggestion>> suggestions, String draft, Revision revision,
                                 Grade best, Instant about, List<Correction> given) {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Revision(String content, int wordCount, Instant at, Grade grade, String error) {}

    static WritingImprovement none() {
        return new WritingImprovement(Map.of(), null, null, null, null, List.of());
    }

    WritingImprovement suggested(Map<String, List<Suggestion>> more) {
        Map<String, List<Suggestion>> all = new LinkedHashMap<>(current());
        all.putAll(more);
        return new WritingImprovement(all, draft, revision, best, markedAt(), given);
    }

    WritingImprovement drafted(String text) {
        return new WritingImprovement(suggestions, text, revision, best, about, given);
    }

    WritingImprovement revised(Revision latest) {
        return new WritingImprovement(suggestions, null, latest, best, about, allGiven());
    }

    WritingImprovement marked(Revision latest, boolean passes) {
        boolean better = passes && (best == null || WritingGrader.points(latest.grade()) > WritingGrader.points(best));
        return new WritingImprovement(suggestions, draft, latest, better ? latest.grade() : best, about,
                given);
    }

    Earlier earlier(Grade first, String text, List<Correction> ownWordings) {
        List<Correction> corrections = new ArrayList<>(first.corrections());
        corrections.addAll(ownWordings);
        corrections.addAll(allGiven());
        return new Earlier(remarked() ? revision.content() : text, corrections);
    }

    private List<Correction> allGiven() {
        List<Correction> all = new ArrayList<>(given == null ? List.of() : given);
        if (remarked()) {
            revision.grade().corrections().stream().filter(c -> !all.contains(c)).forEach(all::add);
        }
        return all;
    }

    boolean remarked() {
        return revision != null && revision.grade() != null;
    }

    Map<String, List<Suggestion>> current() {
        return Objects.equals(about, markedAt()) ? suggestions : Map.of();
    }

    boolean sameTextAs(WritingImprovement other) {
        return Objects.equals(markedAt(), other.markedAt());
    }

    private Instant markedAt() {
        return remarked() ? revision.at() : null;
    }
}
