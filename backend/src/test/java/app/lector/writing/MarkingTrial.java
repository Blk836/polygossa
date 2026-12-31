package app.lector.writing;

import app.lector.ai.AiClient;
import app.lector.ai.AiClients;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Grade;
import app.lector.ai.WritingGrader.RubricScore;
import app.lector.common.ApiException;
import app.lector.text.DifficultyEstimator;
import app.lector.text.NotWords;
import app.lector.token.Language;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import tools.jackson.databind.json.JsonMapper;

final class MarkingTrial {

    private static final double LIMIT_DOLLARS = 1;
    private static final double MILLION = 1_000_000;
    private static final int LEVEL_LENGTH = 2;

    static final List<String> REAL_WORDS = List.of("être", "villageois", "week-end", "j'ai", "l'app", "aiguille",
            "dégoûtant", "bouquins", "truc", "flotte", "gosses", "pelouse", "essoufflé", "parking", "dorénavant",
            "quoique", "bousculer", "grignoter", "éternuer", "feuilleton", "rabougri", "vachement", "chouettes",
            "poireaux", "tartine", "déçue", "sursauter", "frileuse", "empruntées", "qu'elle");
    static final List<String> NOT_WORDS = List.of("maisson", "bonjoure", "parceq", "voiturre", "dévelopement",
            "inteligents", "mangeonss", "aujourdui", "tranquilemment", "beaucou", "châteu", "heureusemant",
            "travaile", "j'aimre", "because", "should", "zwischen", "nicht", "pero", "queste");

    private enum Way { FREE, FREE_AGAIN, A1_TOPIC }

    record Model(String name, double dollarsIn, double dollarsOut) {}

    record Known(String label, String level, String content) {}

    private record Marking(Known text, Model model, Way way, Grade grade, String error, double seconds,
                           double dollars) {

        String level() {
            return grade == null ? null : grade.level();
        }

        int distance() {
            return DifficultyEstimator.LEVELS.indexOf(level()) - DifficultyEstimator.LEVELS.indexOf(text.level());
        }
    }

    private record Sorting(Model model, Set<String> notWords, double dollars) {}

    private static final List<Model> MODELS = List.of(new Model("gpt-6-luna", 0.10, 0.50),
            new Model("gpt-6.1-terra", 1, 5));

    private final String baseUrl;
    private final String key;
    private final double limit;
    private final List<Marking> markings = new ArrayList<>();
    private final List<Sorting> sortings = new ArrayList<>();
    private final List<QuickJobs> quickJobs = new ArrayList<>();
    private double spent;
    private boolean stopped;

    MarkingTrial(String baseUrl, String key, double limit) {
        this.baseUrl = baseUrl;
        this.key = key;
        this.limit = limit;
    }

    void run(List<Known> texts) {
        sortings.addAll(MODELS.parallelStream().map(this::sort).toList());
        spent += sortings.stream().mapToDouble(Sorting::dollars).sum();
        for (Model model : MODELS) {
            double[] dollars = {0};
            quickJobs.add(QuickJobs.run(model.name(), client(model, dollars)));
            spent += dollars[0];
        }
        for (Way way : Way.values()) {
            for (Known text : texts) {
                if (spent >= limit) {
                    stopped = true;
                    return;
                }
                List<Marking> sideBySide = MODELS.parallelStream().map(m -> mark(text, m, way)).toList();
                markings.addAll(sideBySide);
                spent += sideBySide.stream().mapToDouble(Marking::dollars).sum();
            }
        }
    }

    private AiClient client(Model model, double[] dollars) {
        return AiClients.with(Map.of("app.openai.api-key", key, "app.openai.base-url", baseUrl,
                "app.openai.writing-model", model.name(), "app.openai.not-words-model", model.name(),
                "app.openai.meaning-model", model.name()),
                (in, out) -> dollars[0] += (in * model.dollarsIn() + out * model.dollarsOut()) / MILLION);
    }

    private Sorting sort(Model model) {
        double[] dollars = {0};
        List<String> words = Stream.concat(REAL_WORDS.stream(), NOT_WORDS.stream()).sorted().toList();
        Set<String> found = new NotWords(client(model, dollars), null, JsonMapper.shared()).ask(Language.FR, words)
                .map(NotWords.Answer::notWords).orElse(null);
        return new Sorting(model, found, dollars[0]);
    }

    private Marking mark(Known text, Model model, Way way) {
        double[] dollars = {0};
        long start = System.nanoTime();
        Grade grade = null;
        String error = null;
        try {
            WritingGrader grader = new WritingGrader(client(model, dollars));
            int count = WritingRules.count(text.content(), Language.FR);
            grade = grader.grade(new WritingMarker(grader, null).submission(piece(way), text.content(), count), null);
        } catch (ApiException e) {
            error = e.getMessage();
        }
        return new Marking(text, model, way, grade, error, (System.nanoTime() - start) / 1e9, dollars[0]);
    }

    private static WritingTest piece(Way way) {
        return way != Way.A1_TOPIC ? WritingTest.free(null, Language.FR, 3, Instant.EPOCH)
                : WritingTest.topic(null, Language.FR, new PromptBank.Prompt("trial", "A1", null, "Something that matters",
                        "Write about something that matters to you."), 40, Instant.EPOCH);
    }

    String report(List<Known> texts) {
        StringBuilder out = new StringBuilder("# Which model marks best?\n\n## The level\n\n")
                .append("| Model | Exact | Within one level | Tends | Two markings agree | Same as an A1 topic |\n")
                .append("|---|---|---|---|---|---|\n");
        MODELS.forEach(m -> out.append(levels(m, texts)));
        out.append("\n## The marking\n\n| Model | Markings | Failed | Mistakes each | Time each | Cost each |\n")
                .append("|---|---|---|---|---|---|\n");
        MODELS.forEach(m -> out.append(totals(m)));
        out.append("\n## Spotting words that aren't real\n\n| Model | Real words refused | Others let through |\n")
                .append("|---|---|---|\n");
        sortings.forEach(s -> out.append(words(s)));
        out.append(QuickJobs.HEADING);
        quickJobs.forEach(q -> out.append(q.line()));
        out.append(line("%nTotal: %.1f cents.%n", 100 * spent));
        if (stopped) {
            out.append(line("%nStopped early at the limit of %.0f cents.%n", 100 * limit));
        }
        for (Known text : texts) {
            out.append("\n# ").append(text.label()).append("\n\n").append(text.content()).append('\n');
            markings.stream().filter(m -> m.text() == text)
                    .sorted(Comparator.comparing(m -> MODELS.indexOf(m.model())))
                    .forEach(m -> out.append(describe(m)));
        }
        return out.toString();
    }

    private String levels(Model model, List<Known> texts) {
        List<Marking> free = markings.stream()
                .filter(m -> m.model() == model && m.way() != Way.A1_TOPIC && m.level() != null).toList();
        return line("| %s | %s | %s | %+.1f | %s | %s |%n", model.name(), share(free, m -> m.distance() == 0),
                share(free, m -> Math.abs(m.distance()) <= 1),
                free.stream().mapToInt(Marking::distance).average().orElse(0),
                agreement(model, texts, Way.FREE_AGAIN), agreement(model, texts, Way.A1_TOPIC));
    }

    private static <T> String share(List<T> all, Predicate<T> wanted) {
        return all.stream().filter(wanted).count() + " of " + all.size();
    }

    private String agreement(Model model, List<Known> texts, Way other) {
        List<Known> both = texts.stream()
                .filter(t -> level(model, t, Way.FREE) != null && level(model, t, other) != null).toList();
        return share(both, t -> Objects.equals(level(model, t, Way.FREE), level(model, t, other)));
    }

    private String level(Model model, Known text, Way way) {
        Optional<Marking> found = markings.stream()
                .filter(m -> m.model() == model && m.text() == text && m.way() == way).findFirst();
        return found.map(Marking::level).orElse(null);
    }

    private String totals(Model model) {
        List<Marking> all = markings.stream().filter(m -> m.model() == model).toList();
        List<Marking> good = all.stream().filter(m -> m.grade() != null).toList();
        return line("| %s | %d | %d | %.1f | %.1f s | %.2f cents |%n", model.name(), all.size(),
                all.size() - good.size(),
                good.stream().mapToInt(m -> m.grade().corrections().size()).average().orElse(0),
                all.stream().mapToDouble(Marking::seconds).average().orElse(0),
                100 * all.stream().mapToDouble(Marking::dollars).average().orElse(0));
    }

    private static String words(Sorting s) {
        return s.notWords() == null ? line("| %s | failed | failed |%n", s.model().name())
                : line("| %s | %s | %s |%n", s.model().name(), share(REAL_WORDS, s.notWords()::contains),
                        share(NOT_WORDS, w -> !s.notWords().contains(w)));
    }

    private static String describe(Marking m) {
        String head = line("%n## %s, %s (%.1f s, %.2f cents)%n%n", m.model().name(),
                m.way().name().toLowerCase(Locale.ROOT).replace('_', ' '), m.seconds(), 100 * m.dollars());
        if (m.grade() == null) {
            return head + "Failed: " + m.error() + "\n";
        }
        Grade g = m.grade();
        String scores = g.rubric().stream().map(RubricScore::score).map(String::valueOf)
                .collect(Collectors.joining("/"));
        return head + scores + " = " + WritingGrader.points(g) + ", level " + g.level() + ": " + g.levelReason()
                + "\n\n" + g.corrections().stream().map(MarkingTrial::describe).collect(Collectors.joining());
    }

    private static String describe(Correction c) {
        return "- " + c.original() + " → " + c.corrected() + ": " + c.explanation() + "\n";
    }

    private static String line(String format, Object... values) {
        return String.format(Locale.ROOT, format, values).replace("\r\n", "\n");
    }

    static List<Known> known(Path dir) throws IOException {
        if (!Files.isDirectory(dir)) {
            return List.of();
        }
        List<Known> texts = new ArrayList<>();
        try (Stream<Path> files = Files.list(dir)) {
            for (Path file : files.sorted().toList()) {
                String label = file.getFileName().toString().replaceAll("\\.txt$", "");
                String level = label.substring(0, Math.min(LEVEL_LENGTH, label.length()));
                if (DifficultyEstimator.LEVELS.contains(level)) {
                    texts.add(new Known(label, level, Files.readString(file).strip()));
                }
            }
        }
        return texts;
    }

    private static String setting(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value.strip();
    }

    public static void main(String[] args) throws IOException {
        String key = setting("OPENAI_API_KEY", null);
        if (key == null) {
            System.out.println("Set OPENAI_API_KEY first (tools/README.md says how). Nothing was sent.");
            return;
        }
        Path dir = Path.of(setting("KNOWN_LEVELS_DIR", args[1]));
        List<Known> texts = known(dir);
        if (texts.isEmpty()) {
            System.out.println("Put texts of known level in " + dir + " (tools/README.md says how). Nothing was sent.");
            return;
        }
        System.out.println("Marking " + texts.size() + " texts with " + MODELS.size() + " models...");
        MarkingTrial trial = new MarkingTrial(setting("OPENAI_BASE_URL", "https://api.openai.com/v1"), key, LIMIT_DOLLARS);
        trial.run(texts);
        Path report = Path.of(args[0]);
        Files.createDirectories(report.getParent());
        String text = trial.report(texts);
        Files.writeString(report, text);
        System.out.println(text.substring(0, text.indexOf("\n# ")));
        System.out.println("The whole report: " + report.toAbsolutePath());
    }
}
