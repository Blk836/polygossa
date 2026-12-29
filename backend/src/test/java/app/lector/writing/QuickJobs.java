package app.lector.writing;

import app.lector.ai.AiClient;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Rewrite;
import app.lector.ai.WritingGrader.Verdict;
import app.lector.common.ApiException;
import app.lector.dictionary.SentenceMeaningRepository;
import app.lector.dictionary.SentenceMeanings;
import app.lector.token.Language;
import app.lector.token.NativeLanguage;
import app.lector.translation.InContext;
import app.lector.translation.LookupTally;
import java.lang.reflect.Proxy;
import java.time.Clock;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

record QuickJobs(String model, String checks, double checkSeconds, double meaningSeconds, String meanings) {

    static final String HEADING = "\n## Jobs a learner waits for\n\n| Model | Rewrites judged rightly | Time to check | "
            + "Time for a meaning | Meanings |\n|---|---|---|---|---|\n";

    private static final String TEXT = "Hier je suis allé au marché avec ma sœur. J'ai acheté des pomme et du pain. "
            + "Ma sœur a oublié son sac, donc nous avons retourné à la maison. Je suis très content de cet journée.";

    private record Try(Rewrite rewrite, boolean right) {}

    private static final List<Try> TRIES = List.of(
            attempt(0, "des pomme", "des pommes", "Plural", "quelques pommes", true),
            attempt(1, "nous avons retourné", "nous sommes retournés", "Retourner takes être", "nous sommes rentrés", true),
            attempt(2, "cet journée", "cette journée", "Journée is feminine", "ce journée", false),
            attempt(3, "nous avons retourné", "nous sommes retournés", "Retourner takes être", "nous avons retournés", false));

    private static final List<InContext> WORDS = List.of(new InContext("Tu me casses les ", "pieds", "."),
            new InContext("Elle a ", "pris", " le train de huit heures."),
            new InContext("Il a été ", "déçu", " par le résultat."), new InContext("Je n'ai ", "guère", " le temps."),
            new InContext("Le bureau se trouve au premier ", "étage", "."));

    private static Try attempt(int index, String original, String corrected, String why, String rewrite, boolean right) {
        return new Try(new Rewrite(index, new Correction(original, corrected, why), rewrite), right);
    }

    static QuickJobs run(String model, AiClient ai) {
        long start = System.nanoTime();
        String checks = checks(ai);
        double checkSeconds = since(start);
        SentenceMeanings meanings = new SentenceMeanings(ai, nothingSaved(), Clock.systemUTC());
        start = System.nanoTime();
        String found = WORDS.stream().map(w -> meanings.meaning(Language.FR, NativeLanguage.EN, w.word(), w, new LookupTally())
                .map(SentenceMeanings.Found::meaning).orElse("failed")).collect(Collectors.joining("; "));
        return new QuickJobs(model, checks, checkSeconds, since(start) / WORDS.size(), found);
    }

    private static String checks(AiClient ai) {
        try {
            Map<Integer, Verdict> verdicts = new WritingGrader(ai).check(Language.FR, TEXT,
                    TRIES.stream().map(Try::rewrite).toList());
            long right = TRIES.stream().filter(t -> verdicts.get(t.rewrite().index()).ok() == t.right()).count();
            return right + " of " + TRIES.size();
        } catch (ApiException e) {
            return "failed";
        }
    }

    private static double since(long start) {
        return (System.nanoTime() - start) / 1e9;
    }

    private static SentenceMeaningRepository nothingSaved() {
        return (SentenceMeaningRepository) Proxy.newProxyInstance(QuickJobs.class.getClassLoader(),
                new Class<?>[] {SentenceMeaningRepository.class},
                (proxy, method, args) -> method.getReturnType() == Optional.class ? Optional.empty() : 0);
    }

    String line() {
        return String.format(Locale.ROOT, "| %s | %s | %.1f s | %.1f s | %s |\n", model, checks, checkSeconds,
                meaningSeconds, meanings);
    }
}
