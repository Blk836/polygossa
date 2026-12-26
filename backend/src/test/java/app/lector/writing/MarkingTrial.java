package app.lector.writing;

import app.lector.ai.AiClients;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Earlier;
import app.lector.ai.WritingGrader.Grade;
import app.lector.ai.WritingGrader.RubricScore;
import app.lector.common.ApiException;
import app.lector.token.Language;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import tools.jackson.databind.json.JsonMapper;

final class MarkingTrial {

    private static final int RUNS = 2;
    private static final int PIECES = 2;
    private static final double LIMIT_DOLLARS = 0.50;
    private static final double MILLION = 1_000_000;

    record Model(String name, double dollarsIn, double dollarsOut) {}

    record Text(String label, WritingTest piece, String content, Earlier earlier) {}

    private record Marking(Text text, Model model, int run, Grade grade, String error, double seconds,
                           double dollars) {}

    private static final List<Model> MODELS = List.of(new Model("gpt-4.1", 2, 8), new Model("gpt-6-luna", 0.10, 0.50),
            new Model("gpt-6.1-terra", 1, 5));

    private final String baseUrl;
    private final String key;
    private final double limit;
    private final List<Marking> markings = new ArrayList<>();
    private double spent;
    private boolean stopped;

    MarkingTrial(String baseUrl, String key, double limit) {
        this.baseUrl = baseUrl;
        this.key = key;
        this.limit = limit;
    }

    void run(List<Text> texts) {
        for (int run = 1; run <= RUNS; run++) {
            int number = run;
            for (Text text : texts) {
                if (spent >= limit) {
                    stopped = true;
                    return;
                }
                List<Marking> sideBySide = MODELS.parallelStream().map(m -> mark(text, m, number)).toList();
                markings.addAll(sideBySide);
                spent += sideBySide.stream().mapToDouble(Marking::dollars).sum();
            }
        }
    }

    private Marking mark(Text text, Model model, int run) {
        double[] dollars = {0};
        long start = System.nanoTime();
        Grade grade = null;
        String error = null;
        try {
            var ai = AiClients.with(Map.of("app.openai.api-key", key, "app.openai.base-url", baseUrl,
                    "app.openai.writing-model", model.name()),
                    (in, out) -> dollars[0] += (in * model.dollarsIn() + out * model.dollarsOut()) / MILLION);
            WritingGrader grader = new WritingGrader(ai);
            WritingTest piece = text.piece();
            int count = WritingRules.count(text.content(), piece.getLanguage());
            grade = grader.grade(new WritingMarker(grader, null).submission(piece, text.content(), count),
                    text.earlier());
            if (text.earlier() != null) {
                grade = WritingRemark.settle(grade, text.content(), text.earlier());
            }
        } catch (ApiException e) {
            error = e.getMessage();
        }
        return new Marking(text, model, run, grade, error, (System.nanoTime() - start) / 1e9, dollars[0]);
    }

    String report(List<Text> texts) {
        StringBuilder out = new StringBuilder("# Which model marks best?\n\n")
                .append("| Model | Markings | Failed | Mistakes each | Time each | Cost each |\n|---|---|---|---|---|---|\n");
        for (Model model : MODELS) {
            List<Marking> all = markings.stream().filter(m -> m.model() == model).toList();
            List<Marking> good = all.stream().filter(m -> m.grade() != null).toList();
            out.append(line("| %s | %d | %d | %.1f | %.1f s | %.2f cents |%n", model.name(), all.size(),
                    all.size() - good.size(),
                    good.stream().mapToInt(m -> m.grade().corrections().size()).average().orElse(0),
                    all.stream().mapToDouble(Marking::seconds).average().orElse(0),
                    100 * all.stream().mapToDouble(Marking::dollars).average().orElse(0)));
        }
        out.append(line("%nTotal: %.1f cents.%n", 100 * spent));
        if (stopped) {
            out.append(line("%nStopped early at the limit of %.0f cents.%n", 100 * limit));
        }
        for (Text text : texts) {
            out.append("\n## ").append(text.label()).append("\n\n").append(text.content()).append('\n');
            markings.stream().filter(m -> m.text() == text)
                    .sorted(java.util.Comparator.comparing(m -> MODELS.indexOf(m.model())))
                    .forEach(m -> out.append(describe(m)));
        }
        return out.toString();
    }

    private static String describe(Marking m) {
        String head = line("%n### %s, marking %d (%.1f s, %.2f cents)%n%n", m.model().name(), m.run(), m.seconds(),
                100 * m.dollars());
        if (m.grade() == null) {
            return head + "Failed: " + m.error() + "\n";
        }
        Grade g = m.grade();
        String scores = g.rubric().stream().map(RubricScore::score).map(String::valueOf)
                .collect(Collectors.joining("/"));
        return head + scores + " = " + WritingGrader.points(g) + ", level " + g.level() + "\n\n"
                + g.corrections().stream().map(MarkingTrial::describe).collect(Collectors.joining())
                + g.tips().stream().map(t -> "- Tip: " + t.original() + " → " + t.better() + "\n")
                        .collect(Collectors.joining());
    }

    private static String describe(Correction c) {
        return "- " + c.original() + " → " + c.corrected() + (c.missed() == null ? "" : " (missed last time)") + ": "
                + c.explanation() + "\n";
    }

    private static String line(String format, Object... values) {
        return String.format(Locale.ROOT, format, values).replace("\r\n", "\n");
    }

    private static List<Text> latest(Connection db) throws SQLException {
        String mine = "from writing_tests where grade_json is not null and user_id = (select user_id from writing_tests "
                + "where grade_json is not null group by user_id order by count(*) desc limit 1)";
        List<Text> texts = new ArrayList<>();
        Text revision = null;
        try (var query = db.createStatement(); ResultSet r = query.executeQuery("select * " + mine + " order by id desc")) {
            while (r.next()) {
                WritingTest piece = piece(r);
                String about = piece.getSituation() == null ? "Free writing" : piece.getSituation();
                if (texts.size() < PIECES) {
                    texts.add(new Text("First try: " + about, piece, r.getString("content"), null));
                }
                revision = revision == null ? revision(r, piece, about) : revision;
            }
        }
        if (revision != null) {
            texts.add(revision);
        }
        return texts;
    }

    private static WritingTest piece(ResultSet r) throws SQLException {
        Language language = Language.valueOf(r.getString("language"));
        int minimum = r.getInt("minimum");
        String situation = r.getString("situation");
        return situation == null ? WritingTest.free(null, language, minimum, Instant.EPOCH)
                : WritingTest.topic(null, language, new PromptBank.Prompt(r.getString("prompt_id"), r.getString("level"),
                        null, situation), minimum, Instant.EPOCH);
    }

    private static Text revision(ResultSet r, WritingTest piece, String about) throws SQLException {
        String stored = r.getString("improve_json");
        WritingImprovement i = stored == null ? WritingImprovement.none()
                : JsonMapper.shared().readValue(stored, WritingImprovement.class);
        if (i.revision() == null) {
            return null;
        }
        Grade first = JsonMapper.shared().readValue(r.getString("grade_json"), Grade.class);
        Earlier earlier = new WritingImprovement(Map.of(), null, null, null, null, i.given()).earlier(first);
        return new Text("Revision: " + about, piece, i.revision().content(), earlier);
    }

    private static String setting(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value.strip();
    }

    public static void main(String[] args) throws SQLException, IOException {
        String key = setting("OPENAI_API_KEY", null);
        if (key == null) {
            System.out.println("Set OPENAI_API_KEY first (tools/README.md says how). Nothing was sent.");
            return;
        }
        List<Text> texts;
        try (Connection db = DriverManager.getConnection(
                setting("DATABASE_URL", "jdbc:postgresql://localhost:5432/lector"), setting("DATABASE_USER", "lector"),
                setting("DATABASE_PASSWORD", "lector"))) {
            db.setReadOnly(true);
            texts = latest(db);
        }
        System.out.println("Marking " + texts.size() + " texts with " + MODELS.size() + " models, " + RUNS + " times each...");
        MarkingTrial trial = new MarkingTrial(setting("OPENAI_BASE_URL", "https://api.openai.com/v1"), key, LIMIT_DOLLARS);
        trial.run(texts);
        Path report = Path.of(args[0]);
        Files.createDirectories(report.getParent());
        String text = trial.report(texts);
        Files.writeString(report, text);
        System.out.println(text.substring(0, text.contains("\n## ") ? text.indexOf("\n## ") : text.length()));
        System.out.println("The whole report: " + report.toAbsolutePath());
    }
}
