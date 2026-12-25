package app.lector.ai;

import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Grade;
import app.lector.common.ApiException;
import app.lector.token.Language;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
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

    private final AiClient ai;

    public WritingCoach(AiClient ai) {
        this.ai = ai;
    }

    public Map<String, List<Suggestion>> suggest(Language language, String level, String situation, Grade grade,
                                                 List<String> parts) {
        JsonNode r = ai.reply(AiJob.WRITING_SUGGEST, ai.writingModel(), system(language, level, parts),
                user(situation, grade, parts)).json();
        Map<String, List<Suggestion>> out = new LinkedHashMap<>();
        for (String part : parts) {
            List<Suggestion> found = read(r.path("suggestions").path(part), grade.correctedText());
            if (found.isEmpty()) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "ai_error", "The AI service returned no suggestions");
            }
            out.put(part, found);
        }
        return out;
    }

    private static List<Suggestion> read(JsonNode nodes, String text) {
        List<Suggestion> out = new ArrayList<>();
        for (JsonNode node : nodes) {
            String advice = node.path("advice").asString("").strip();
            String quote = node.path("quote").asString("").strip();
            if (!advice.isEmpty() && out.size() < MAX_SUGGESTIONS) {
                out.add(new Suggestion(quote.isEmpty() || !text.contains(quote) ? null : quote, advice));
            }
        }
        return out;
    }

    private static String system(Language language, String level, List<String> parts) {
        String lang = language.displayName();
        String shape = parts.stream().map(p -> "\"" + p + "\": [{\"quote\": string, \"advice\": string}]")
                .collect(Collectors.joining(", "));
        return "You are a writing coach for a " + lang + " learner" + (level == null ? "" : " at CEFR " + level)
                + ". Their mistakes are already corrected; they will now revise the text themselves to raise the "
                + "score of these parts: " + String.join(", ", parts) + ". For each part give 2 or 3 suggestions, the "
                + "most useful first, within the learner's reach at their level. Each points to one place in the "
                + "text or names something to add. \"quote\" is copied exactly from the text (a few words), or empty "
                + "when it is about adding something. \"advice\" is one or two short sentences in English saying what "
                + "to try. You may name a word, a linking word or a structure in " + lang + " to try, but never write the new "
                + "sentence for them. Only suggest changes that would make the text better: never call correct "
                + "wording wrong. " + about(parts) + "Reply with JSON: {\"suggestions\": {" + shape + "}}.";
    }

    private static String about(List<String> parts) {
        return parts.stream().map(p -> switch (p) {
            case "task" -> "For task: points of the topic that are missing or thin, and what detail to add. ";
            case "grammar" -> "For grammar: group the mistakes listed below by kind and name the pattern to watch for "
                    + "(for example \"4 of your mistakes were missing accents\"), counting only mistakes listed, "
                    + "without repeating each correction. ";
            case "vocabulary" -> "For vocabulary: words that are vague or repeated, and kinds of word to add. ";
            default -> "For coherence: which sentences to link or reorder, and linking words to try. ";
        }).collect(Collectors.joining());
    }

    private static String user(String situation, Grade grade, List<String> parts) {
        String scores = grade.rubric().stream().filter(r -> parts.contains(r.criterion()))
                .map(r -> r.criterion() + " " + r.score() + " / 5: " + r.comment()).collect(Collectors.joining("\n"));
        String mistakes = !parts.contains("grammar") || grade.corrections().isEmpty() ? ""
                : "\n\nMistakes the learner made and has corrected:\n" + grade.corrections().stream()
                        .map(WritingCoach::line).collect(Collectors.joining("\n"));
        return (situation == null ? "Free writing (no topic)." : "Topic: " + situation) + "\n\nTeacher's scores:\n"
                + scores + mistakes + "\n\nText:\n" + grade.correctedText();
    }

    private static String line(Correction c) {
        return c.original() + " -> " + c.corrected() + " (" + c.explanation() + ")";
    }
}
