package app.lector.ai;

import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Grade;
import app.lector.common.ApiException;
import app.lector.token.Language;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

@Service
public class WritingCoach {

    static final int MAX_SUGGESTIONS = 3;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Suggestion(String quote, String advice) {}

    public record Piece(Language language, String level, String situation, String text, Grade grade,
                        List<Correction> unsolved, boolean revised) {}

    private static final int TELLING_LENGTH = 4;

    private final AiClient ai;

    public WritingCoach(AiClient ai) {
        this.ai = ai;
    }

    public Map<String, List<Suggestion>> suggest(Piece piece, List<String> parts) {
        Map<String, List<Suggestion>> found = suggestWhatItCan(piece, parts);
        if (found.containsValue(List.<Suggestion>of())) {
            throw nothingFound();
        }
        return found;
    }

    public Map<String, List<Suggestion>> suggestWhatItCan(Piece piece, List<String> parts) {
        JsonNode r = ai.reply(AiJob.WRITING_SUGGEST, ai.writingModel(), system(piece, parts), user(piece, parts))
                .json();
        Map<String, List<Suggestion>> out = new LinkedHashMap<>();
        for (String part : parts) {
            out.put(part, read(r.path("suggestions").path(part), piece, part));
        }
        if (out.values().stream().allMatch(List::isEmpty)) {
            throw nothingFound();
        }
        return out;
    }

    private static ApiException nothingFound() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "ai_error", "The AI service returned no suggestions");
    }

    private static List<Suggestion> read(JsonNode nodes, Piece piece, String part) {
        List<Suggestion> out = new ArrayList<>();
        for (JsonNode node : nodes) {
            String advice = node.path("advice").asString("").strip();
            String quote = node.path("quote").asString("").strip();
            if (!advice.isEmpty() && !givesAnAnswerAway(advice, piece) && out.size() < MAX_SUGGESTIONS) {
                out.add(new Suggestion(quotable(quote, piece, part) ? quote : null, advice));
            }
        }
        return out;
    }

    private static boolean givesAnAnswerAway(String advice, Piece piece) {
        String said = advice.toLowerCase(Locale.ROOT);
        return piece.unsolved().stream().map(c -> c.corrected().toLowerCase(Locale.ROOT))
                .anyMatch(answer -> answer.length() >= TELLING_LENGTH && said.contains(answer));
    }

    private static boolean quotable(String quote, Piece piece, String part) {
        if (quote.isEmpty()) {
            return false;
        }
        return piece.text().contains(quote) || "grammar".equals(part) && !piece.revised()
                && piece.grade().corrections().stream().anyMatch(c -> c.original().contains(quote));
    }

    private static String system(Piece piece, List<String> parts) {
        String lang = piece.language().displayName();
        String level = piece.level();
        String stage = piece.revised() ? "They have already revised this text once and have seen the corrections of the "
                + "mistakes listed below, so don't repeat those; they will now revise it again. Suggest what would "
                + "help this version, not what it already does, as they work on"
                : piece.unsolved().isEmpty() ? "Their mistakes are already corrected; they will now revise"
                : "They are still correcting the mistakes listed below by themselves, so never reveal or hint at a "
                        + "corrected form. A quote that contains a mistake keeps it as the learner wrote it. "
                        + "Afterwards they will revise";
        String shape = parts.stream().map(p -> "\"" + p + "\": [{\"quote\": string, \"advice\": string}]")
                .collect(Collectors.joining(", "));
        return "You are a writing coach for a " + lang + " learner" + (level == null ? "" : " at CEFR " + level)
                + ". " + stage + " the text themselves to raise the "
                + "score of these parts: " + String.join(", ", parts) + ". For each part give 2 or 3 suggestions, the "
                + "most useful first, within the learner's reach at their level. Each points to one place in the "
                + "text or names something to add. \"quote\" is copied exactly from the text (a few words), or empty "
                + "when it is about adding something new. Advice about something in the text always has a quote. \"advice\" is one or two short sentences in English saying what "
                + "to try. You may name a word, a linking word or a structure in " + lang + " to try, but never write the new "
                + "sentence for them. Only suggest changes that would make the text better: never call correct "
                + "wording wrong. " + about(parts, piece) + "Reply with JSON: {\"suggestions\": {" + shape + "}}.";
    }

    private static String about(List<String> parts, Piece piece) {
        return parts.stream().map(p -> switch (p) {
            case "task" -> "For task: points of the topic that are missing or thin, and what detail to add. ";
            case "grammar" -> "For grammar: group the mistakes listed below by kind and name the pattern to watch for "
                    + "(for example \"4 of your mistakes were missing accents\"), counting only mistakes listed, "
                    + "without repeating each correction. " + quoting(piece);
            case "vocabulary" -> "For vocabulary: words that are vague or repeated, and kinds of word to add. ";
            default -> "For coherence: which sentences to link or reorder, and linking words to try. ";
        }).collect(Collectors.joining());
    }

    private static String quoting(Piece piece) {
        return piece.revised() || piece.grade().corrections().isEmpty() ? ""
                : "When a grammar suggestion is about mistakes, its \"quote\" is one of those mistakes, copied exactly "
                        + "from the listed mistakes, never a correct part of the text. ";
    }

    private static String user(Piece piece, List<String> parts) {
        Grade grade = piece.grade();
        String situation = piece.situation();
        String scores = grade.rubric().stream().filter(r -> parts.contains(r.criterion()))
                .map(r -> r.criterion() + " " + r.score() + " / 5: " + r.comment()).collect(Collectors.joining("\n"));
        String mistakes = grade.corrections().isEmpty()
                || !parts.contains("grammar") && piece.unsolved().isEmpty() && !piece.revised() ? ""
                : "\n\nThe learner's mistakes:\n" + grade.corrections().stream()
                        .map(c -> line(c, piece.unsolved().contains(c))).collect(Collectors.joining("\n"));
        String tips = grade.tips() == null || grade.tips().isEmpty() ? ""
                : "\n\nTips the learner already has (don't repeat them):\n" + grade.tips().stream()
                        .map(t -> t.original() + " -> " + t.better()).collect(Collectors.joining("\n"));
        return (situation == null ? "Free writing (no topic)." : "Topic: " + situation) + "\n\nTeacher's scores:\n"
                + scores + mistakes + tips + "\n\nText:\n" + piece.text();
    }

    private static String line(Correction c, boolean unsolved) {
        return c.original() + (unsolved ? "" : " -> " + c.corrected()) + " (" + c.explanation() + ")";
    }
}
