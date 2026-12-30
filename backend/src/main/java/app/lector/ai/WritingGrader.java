package app.lector.ai;

import app.lector.text.DifficultyEstimator;
import app.lector.token.Language;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;
import tools.jackson.databind.JsonNode;

@Service
public class WritingGrader {

    public static final List<String> CRITERIA = List.of("task", "grammar", "vocabulary", "coherence");
    public static final List<String> FREE_CRITERIA = List.of("grammar", "vocabulary", "coherence");

    public static final String PROMPT_VERSION = "2026-12-29.5";

    static final int MAX_CORRECTIONS = 15;
    static final int MAX_TIPS = 3;
    private static final int CHECK_TEXT_CHARS = 3000;
    private static final int LEVEL_MINIMUM_WORDS = 40;
    private static final String TOO_SHORT = "Too short to judge a level";
    static final List<String> KINDS = List.of("Spelling", "Accent", "Capital letter", "Punctuation", "Agreement",
            "Verb form", "Verb tense", "Word choice", "Preposition", "Article", "Word order", "Missing word",
            "Extra word");

    public record RubricScore(String criterion, int score, String comment) {}

    public record Correction(String original, String corrected, String explanation,
                             @JsonInclude(JsonInclude.Include.NON_NULL) Boolean missed,
                             @JsonInclude(JsonInclude.Include.NON_NULL) String kind) {

        public Correction(String original, String corrected, String explanation) {
            this(original, corrected, explanation, null, null);
        }

        public Correction asMissed() {
            return new Correction(original, corrected, explanation, true, kind);
        }
    }

    public record Earlier(String text, List<Correction> corrections) {}

    public record Tip(String original, String better, String explanation) {}

    public record Grade(int score, String level, List<RubricScore> rubric, List<Correction> corrections,
                        String correctedText, String summary, List<Tip> tips,
                        @JsonInclude(JsonInclude.Include.NON_NULL) String levelReason) {

        public Grade(int score, String level, List<RubricScore> rubric, List<Correction> corrections,
                     String correctedText, String summary, List<Tip> tips) {
            this(score, level, rubric, corrections, correctedText, summary, tips, null);
        }

        Grade reading(String newLevel, String reason) {
            return new Grade(score, newLevel, rubric, corrections, correctedText, summary, tips, reason);
        }
    }

    public record Submission(Language language, String level, String situation, int minimum, String unit, int count,
                             String content, String skill, String skillCheck, String structure) {

        boolean free() {
            return situation == null;
        }
    }

    public record Rewrite(int index, Correction mistake, String text) {}

    public record Verdict(boolean ok, String hint) {}

    private final AiClient ai;

    public WritingGrader(AiClient ai) {
        this.ai = ai;
    }

    public String model() {
        return ai.writingModel();
    }

    public Grade grade(Submission s, Earlier earlier) {
        List<String> criteria = s.free() ? FREE_CRITERIA : CRITERIA;
        JsonNode r = ai.reply(AiJob.WRITING_GRADE, model(), WritingPrompts.grade(s, criteria) + WritingPrompts.consistent(earlier),
                WritingPrompts.answer(s) + WritingPrompts.history(earlier)).json();
        Grade grade = parse(r, s.content(), criteria);
        return s.count() < LEVEL_MINIMUM_WORDS ? grade.reading(null, TOO_SHORT) : grade;
    }

    public Map<Integer, Verdict> check(Language language, String content, List<Rewrite> rewrites) {
        String text = content.length() > CHECK_TEXT_CHARS ? content.substring(0, CHECK_TEXT_CHARS) + "…" : content;
        JsonNode r = ai.reply(AiJob.WRITING_CHECK, model(), WritingPrompts.check(language),
                WritingPrompts.rewrites(text, rewrites)).json();
        return parseCheck(r, rewrites.stream().map(Rewrite::index).toList());
    }

    public static int points(Grade grade) {
        return grade.rubric().stream().mapToInt(RubricScore::score).sum();
    }

    public static int outOf(Grade grade) {
        return 5 * grade.rubric().size();
    }

    static Grade parse(JsonNode r, String original) {
        return parse(r, original, CRITERIA);
    }

    static Grade parse(JsonNode r, String original, List<String> criteria) {
        List<RubricScore> rubric = new ArrayList<>();
        int sum = 0;
        for (String c : criteria) {
            JsonNode node = r.path("rubric").path(c);
            int score = clamp(node.path("score").asInt(1), 1, 5);
            sum += score;
            rubric.add(new RubricScore(c, score, node.path("comment").asString("")));
        }
        int score = Math.round(sum * 100f / (5 * criteria.size()));
        String level = level(r.path("level"));
        String reason = r.path("levelReason").asString("").strip();
        return new Grade(score, level, rubric, corrections(r.path("corrections")),
                r.path("correctedText").asString(original), r.path("summary").asString(""), tips(r.path("tips")),
                level == null || reason.isEmpty() ? null : reason);
    }

    private static List<Correction> corrections(JsonNode nodes) {
        List<Correction> out = new ArrayList<>();
        for (JsonNode c : nodes) {
            String original = c.path("original").asString("").strip();
            String corrected = c.path("corrected").asString("").strip();
            if (!original.isEmpty() && !corrected.isEmpty() && !original.equals(corrected)
                    && out.size() < MAX_CORRECTIONS) {
                out.add(new Correction(original, corrected, c.path("explanation").asString(""), null,
                        kind(c.path("kind").asString(""))));
            }
        }
        return out;
    }

    private static String kind(String said) {
        return KINDS.stream().filter(k -> k.equalsIgnoreCase(said.strip())).findFirst().orElse(null);
    }

    private static List<Tip> tips(JsonNode nodes) {
        List<Tip> out = new ArrayList<>();
        for (JsonNode t : nodes) {
            if (out.size() < MAX_TIPS) {
                out.add(new Tip(t.path("original").asString(""), t.path("better").asString(""),
                        t.path("explanation").asString("")));
            }
        }
        return out;
    }

    public static Map<Integer, Verdict> parseCheck(JsonNode r, List<Integer> asked) {
        Map<Integer, Verdict> out = new HashMap<>();
        for (Integer index : asked) {
            out.put(index, new Verdict(false, ""));
        }
        for (JsonNode node : r.path("results")) {
            int index = node.path("index").asInt(-1);
            if (out.containsKey(index)) {
                boolean ok = node.path("ok").asBoolean(false);
                out.put(index, new Verdict(ok, ok ? "" : node.path("hint").asString("")));
            }
        }
        return out;
    }

    private static String level(JsonNode node) {
        String level = node.isString() ? node.asString().strip().toUpperCase(Locale.ROOT) : "";
        return DifficultyEstimator.LEVELS.contains(level) ? level : null;
    }

    private static int clamp(int value, int min, int max) {
        return Math.max(min, Math.min(max, value));
    }
}
