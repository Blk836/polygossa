package app.lector.writing;

import app.lector.ai.AiClient;
import app.lector.ai.AiClients;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Grade;
import app.lector.common.ApiException;
import app.lector.text.DifficultyEstimator;
import app.lector.token.Language;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Stream;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

final class WordingTrial {

    private static final double LIMIT_DOLLARS = 1;
    private static final double DOLLARS_IN = 1.0 / 1_000_000;
    private static final double DOLLARS_OUT = 5.0 / 1_000_000;
    private static final double MOST_PER_MARKING = 0.02;
    private static final int SIDE_BY_SIDE = 4;
    private static final int MOST_TEXTS = 40;
    private static final int FEWEST_WORDS = 40;
    private static final String WORDING_STARTS = "Decide \"level\" last";

    private enum Wording {
        APP("The app's"), NEW("The new one");

        private final String label;

        Wording(String label) {
            this.label = label;
        }
    }

    record Rated(String id, String level, String text) {}

    private record Marking(Rated text, Wording wording, Grade grade, double dollars) {

        int distance() {
            return DifficultyEstimator.LEVELS.indexOf(grade.level()) - DifficultyEstimator.LEVELS.indexOf(text.level());
        }
    }

    private final String baseUrl;
    private final String key;
    private final double limit;
    private final String candidate;
    private final List<Marking> markings = new ArrayList<>();
    private double spent;
    private boolean stopped;

    WordingTrial(String baseUrl, String key, double limit, String candidate) {
        this.baseUrl = baseUrl;
        this.key = key;
        this.limit = limit;
        this.candidate = candidate;
    }

    void run(List<Rated> texts) {
        for (int from = 0; from < texts.size(); from += SIDE_BY_SIDE) {
            List<Rated> group = texts.subList(from, Math.min(texts.size(), from + SIDE_BY_SIDE));
            if (spent + group.size() * 2 * MOST_PER_MARKING > limit) {
                stopped = true;
                return;
            }
            List<Marking> marked = group.stream().flatMap(t -> Stream.of(Wording.values()).map(w -> Map.entry(t, w)))
                    .toList().parallelStream().map(e -> mark(e.getKey(), e.getValue())).toList();
            markings.addAll(marked);
            spent += marked.stream().mapToDouble(Marking::dollars).sum();
            System.out.printf(Locale.ROOT, "%d of %d texts, %.0f cents%n", from + group.size(), texts.size(), 100 * spent);
        }
    }

    private Marking mark(Rated text, Wording wording) {
        double[] dollars = {0};
        AiClient ai = AiClients.with(Map.of("app.openai.api-key", key, "app.openai.base-url", baseUrl),
                (in, out) -> dollars[0] += in * DOLLARS_IN + out * DOLLARS_OUT,
                wording == Wording.APP ? s -> s : this::reworded);
        Grade grade = null;
        try {
            WritingGrader grader = new WritingGrader(ai);
            grade = grader.grade(new WritingMarker(grader, null).submission(
                    WritingTest.free(null, Language.FR, 3, Instant.EPOCH), text.text(),
                    WritingRules.count(text.text(), Language.FR)), null);
        } catch (ApiException e) {
            System.out.println(text.id() + ": " + e.getMessage());
        }
        return new Marking(text, wording, grade != null && grade.level() == null ? null : grade, dollars[0]);
    }

    private String reworded(String instructions) {
        int start = instructions.indexOf(WORDING_STARTS);
        if (start < 0) {
            throw new IllegalStateException("The app's level wording no longer starts with " + WORDING_STARTS);
        }
        return instructions.substring(0, start) + candidate;
    }

    String report() {
        StringBuilder out = new StringBuilder("# Which wording judges the level best?\n\n")
                .append("| Wording | Exact | Within one level | Tends |\n|---|---|---|---|\n");
        for (Wording w : Wording.values()) {
            out.append(row(w.label, good(w)));
        }
        out.append("\n| Rated | Texts | The app's, exact | The new one, exact |\n|---|---|---|---|\n");
        for (String level : DifficultyEstimator.LEVELS) {
            long texts = markings.stream().filter(m -> m.text().level().equals(level)).map(Marking::text).distinct().count();
            if (texts > 0) {
                out.append(line("| %s | %d | %d | %d |%n", level, texts, exact(Wording.APP, level), exact(Wording.NEW, level)));
            }
        }
        out.append(line("%nFailed: %d%nTotal: %.1f cents.%n", markings.stream().filter(m -> m.grade() == null).count(),
                100 * spent));
        if (stopped) {
            out.append(line("%nStopped early to stay under %.0f cents.%n", 100 * limit));
        }
        out.append("\n# Texts judged differently from the raters\n\n");
        markings.stream().filter(m -> m.grade() != null && m.distance() != 0).forEach(m -> out.append(line(
                "- %s: rated %s, %s wording said %s: %s%n", m.text().id(), m.text().level(),
                m.wording() == Wording.APP ? "the app's" : "the new", m.grade().level(), m.grade().levelReason())));
        return out.toString();
    }

    private List<Marking> good(Wording wording) {
        return markings.stream().filter(m -> m.wording() == wording && m.grade() != null).toList();
    }

    private long exact(Wording wording, String level) {
        return good(wording).stream().filter(m -> m.text().level().equals(level) && m.distance() == 0).count();
    }

    private static String row(String label, List<Marking> all) {
        return line("| %s | %d of %d | %d of %d | %+.1f |%n", label,
                all.stream().filter(m -> m.distance() == 0).count(), all.size(),
                all.stream().filter(m -> Math.abs(m.distance()) <= 1).count(), all.size(),
                all.stream().mapToInt(Marking::distance).average().orElse(0));
    }

    private static String line(String format, Object... values) {
        return String.format(Locale.ROOT, format, values).replace("\r\n", "\n");
    }

    static List<Rated> rated(Path file) throws IOException {
        if (!Files.isRegularFile(file)) {
            return List.of();
        }
        Map<String, Integer> turns = new HashMap<>();
        Map<Rated, Integer> turn = new HashMap<>();
        List<Rated> texts = new ArrayList<>();
        for (JsonNode row : JsonMapper.shared().readTree(Files.readString(file))) {
            Rated text = new Rated(row.path("id").asString(), row.path("level").asString(), row.path("text").asString());
            if (DifficultyEstimator.LEVELS.contains(text.level())
                    && WritingRules.count(text.text(), Language.FR) >= FEWEST_WORDS) {
                turn.put(text, turns.merge(text.level(), 1, Integer::sum));
                texts.add(text);
            }
        }
        return texts.stream().sorted(Comparator.<Rated>comparingInt(turn::get).thenComparing(Rated::level))
                .limit(MOST_TEXTS).toList();
    }

    static String missing(String key, List<Rated> texts, String candidate) {
        if (key == null) {
            return "Set OPENAI_API_KEY first.";
        }
        if (texts.isEmpty()) {
            return "There are no rated texts in heldout.json.";
        }
        return candidate.isBlank() ? "There is no new wording in candidate.txt." : null;
    }

    private static String setting(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value.strip();
    }

    public static void main(String[] args) throws IOException {
        Path dir = Path.of(setting("RATED_TEXTS_DIR", args[1]));
        String key = setting("OPENAI_API_KEY", null);
        List<Rated> texts = rated(dir.resolve("heldout.json"));
        Path wording = dir.resolve("candidate.txt");
        String candidate = Files.isRegularFile(wording) ? Files.readString(wording) : "";
        String missing = missing(key, texts, candidate);
        if (missing != null) {
            System.out.println(missing + " Looked in " + dir + " (tools/README.md says how). Nothing was sent.");
            return;
        }
        WordingTrial trial = new WordingTrial(setting("OPENAI_BASE_URL", "https://api.openai.com/v1"), key,
                LIMIT_DOLLARS, candidate);
        trial.run(texts);
        String text = trial.report();
        Path report = Path.of(args[0]);
        Files.createDirectories(report.getParent());
        Files.writeString(report, text);
        System.out.println(text.substring(0, text.indexOf("\n# Texts")));
        System.out.println("The whole report: " + report.toAbsolutePath());
    }
}
