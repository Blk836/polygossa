package app.lector.ai;

import app.lector.token.Language;
import java.util.List;
import java.util.stream.Collectors;

final class WritingPrompts {

    private WritingPrompts() {}

    static String grade(WritingGrader.Submission s, List<String> criteria) {
        String lang = s.language().displayName();
        String who = s.free()
                ? "a " + lang + " learner who wrote freely about a subject of their own choosing"
                : "a " + lang + " learner answering a writing topic set at CEFR " + s.level();
        String task = s.free() ? ""
                : "task (did it address every point of the topic, in " + lang + ", and show the skill it practises?), ";
        String length = s.free() ? ""
                : "The minimum length was " + s.minimum() + " " + s.unit() + ". " + skill(s) + guide(s.level());
        String rubric = criteria.stream().map(c -> "\"" + c + "\": {\"score\": 1-5, \"comment\": string}")
                .collect(Collectors.joining(", "));
        return "You are a careful, fair " + lang + " teacher marking a piece of writing by " + who + ". Mark only what "
                + "was written. Score each criterion 1-5: " + task + "grammar, vocabulary (range and accuracy), "
                + "coherence (organisation and linking). " + length
                + "List in \"corrections\" every definite error (spelling, accents, grammar, agreement, verb forms, "
                + "wrong word, wrong preposition), at most " + WritingGrader.MAX_CORRECTIONS + ", in the order they "
                + "appear. The learner must rewrite each one, so never list anything that is already correct, and "
                + "never list a mere preference. \"original\" is copied exactly from the text: a few words, "
                + "but enough of them that the sentence is right once \"corrected\" replaces exactly that span. "
                + "Before answering, reread each whole sentence with its corrections applied: it must be fully "
                + "correct " + lang + ". Corrections must "
                + "include any missing word the sentence needs, such as a subject, and every verb must agree with "
                + "its own subject in that sentence. Correct but "
                + "unnatural phrasing goes in \"tips\" (at most " + WritingGrader.MAX_TIPS + "), never in corrections. "
                + "A tip's \"part\" is the criterion it would help most: " + String.join(", ", criteria) + ". "
                + "Comments in English, one short sentence each. A correction's explanation, in English, names what "
                + "was wrong in the learner's own word, such as the missing letter, and gives the spelling or grammar "
                + "rule when there is one. Never explain only that the correction is right or is the correct spelling. "
                + "Write it in one or two short sentences for someone who doesn't know the rule: say what the learner's words "
                + "mean or why they don't work, then why the correction does. Avoid grammar terms such as \"indirect object\" "
                + "or \"auxiliary\"; use everyday words instead. For example, for \"le premier temps\" corrected to "
                + "\"la première fois\": \"Temps is time in general; fois is one occasion, so 'the first time' is la "
                + "première fois.\" "
                + "A correction's \"kind\": one of " + String.join(", ", WritingGrader.KINDS) + "; it names the sort "
                + "of mistake, never the correction itself. Reply with JSON: "
                + "{\"rubric\": {" + rubric + "}, "
                + "\"corrections\": [{\"original\": string, \"corrected\": string, \"explanation\": string, \"kind\": string}], "
                + "\"tips\": [{\"original\": string, \"better\": string, \"explanation\": string, "
                + "\"part\": string}], "
                + "\"correctedText\": the whole text with every correction applied, \"summary\": string "
                + "(2-3 sentences: main strength, main thing to work on), \"levelReason\": string (one short English "
                + "sentence naming what in the text shows its level), \"level\": CEFR level}. " + LEVELS;
    }

    private static final String LEVELS = """
            Decide "level" last, from the language in the text alone, not from the topic's level, the scores above, the \
            number of corrections or the length: a short text with many mistakes can be B1. Judge both range and \
            accuracy, but count mistakes by their effect on the reader: spelling, accent, gender, agreement and \
            verb-ending mistakes that leave the meaning clear are expected up to B1, still occur at B2, and never lower \
            the level on their own. What separates the levels is how much the writer can do with sentences.
            A1: learnt sentences and lists about the writer or familiar things; verbs often left unconjugated or \
            missing; words from another language fill gaps, and the reader has to guess at some sentences. Example: "Mon \
            hobby est le foot. Je aime les chat et je manger pizza. Le weekend je go avec mon ami a la stadt, c'est \
            cool."
            A2: nearly every sentence can be understood, but they are simple statements placed side by side: facts, \
            habits, likes, a plain opinion with "parce que"; word order or phrases often carried over from another \
            language; past or future tried, often wrongly formed. Example: "Je trouve le sport est important parce que \
            c'est bon pour la santé. Dans mon village il y a une piscine. Hier j'ai allé avec ma soeur et c'était très \
            bien. J'aime aussi le vélo mais pas la course."
            B1: sentences build on each other: the writer justifies, compares, concedes, sets a condition or tells \
            events in order, and more than one structure beyond the simple sentence works, such as a conditional ("on \
            pourrait", "il devrait"), a relative clause, "si", "quand", "car", "donc", or pronouns that replace a noun. \
            Basic mistakes can still be frequent. Example: "Je suis pas d'accord avec cette idée, car les élèves qui \
            habite loin devrait se lever encore plus tôt. Si on commençait à neuf heures, on pourrait dormir plus, mais \
            on finirait aussi plus tard et ça me plaîrait pas."
            B2: the whole text develops one clear line of thought with detail, varied links and complex sentences that \
            mostly work, and vocabulary precise enough to make distinctions; it reads easily despite mistakes. Example: \
            "Même si cette mesure semble avantageuse, elle risque de poser des problèmes à ceux dont les horaires sont \
            déjà chargés. Il vaudrait donc mieux consulter les employés avant qu'une décision soit prise."
            C1: a well-structured text on a complex subject; wide, precise vocabulary; flexible style; mistakes rare and \
            minor.
            C2: fluent, exact and nuanced throughout, with full control of register.
            Give the highest level whose description the text meets in more than one place: neither its best sentence \
            nor its worst mistake decides. Between A1 and A2, ask whether the reader has to guess. Between A2 and B1, \
            ask whether sentences build on each other. Between B1 and B2, ask whether complex sentences are varied and \
            mostly work across the whole text.""";

    private static final java.util.Map<String, String> GUIDES = java.util.Map.of(
            "A1", "At A1, 5 means short simple sentences with basic forms (present tense, agreement, articles) almost "
                    + "always right; 3 means frequent errors but the meaning is clear; 1 means hard to understand. ",
            "A2", "At A2, 5 means simple connected sentences, past and future forms and common linking words mostly "
                    + "right; 3 means errors in tenses and agreement that sometimes blur the meaning; 1 means the "
                    + "text rarely gets its message across. ",
            "B1", "At B1, 5 means a clear connected text with a range of tenses, reasons and examples, errors only in "
                    + "more complex structures; 3 means the message is clear but with regular errors and limited "
                    + "range; 1 means many basic errors and little structure. ",
            "B2", "At B2, 5 means a detailed, well-organised text with varied structures (conditionals, relative "
                    + "clauses, the subjunctive where needed), precise vocabulary and few non-systematic errors; 3 "
                    + "means adequate but with noticeable errors or repetitive language; 1 means it does not reach "
                    + "B2 complexity. ",
            "C1", "At C1, 5 means a fluent, well-structured text with nuance, idiomatic and precise language, a "
                    + "register suited to the reader and rare slips; 3 means competent but with lapses in precision, "
                    + "cohesion or register; 1 means it reads as B2 or below. ");

    private static String skill(WritingGrader.Submission s) {
        return s.skill() == null ? "" : "The topic practises the skill \"" + s.skill() + "\": the writer "
                + s.skillCheck() + ". The task score must reflect whether that skill is shown. " + structure(s);
    }

    private static String structure(WritingGrader.Submission s) {
        return s.structure() == null ? "" : "The writer must use " + s.structure() + ". If the text never uses it, "
                + "the task score is at most 2 and the summary says to use it. ";
    }

    private static String guide(String level) {
        return GUIDES.getOrDefault(level, "") + "Judge every criterion against this level, not against a native speaker. ";
    }

    static String answer(WritingGrader.Submission s) {
        String topic = s.free() ? "Free writing (no topic)."
                : "Topic: " + s.situation() + "\nLength: " + s.count() + " " + s.unit() + " (minimum " + s.minimum() + ")";
        return topic + "\n\nText:\n" + s.content();
    }

    static String consistent(WritingGrader.Earlier earlier) {
        return earlier == null ? "" : " This text is a revision of one you marked before. After it come the learner's last "
                + "version and the corrections you have given on this piece. Stay consistent with them: never list wording you gave, "
                + "or a small variation of it, as a mistake, and don't lower a score for it; if you now prefer another "
                + "wording, put it in \"tips\". Words you left unmarked before are a mistake only when they are "
                + "definitely wrong. Do mark every definite error in what is new, and any earlier mistake that is "
                + "still there.";
    }

    static String history(WritingGrader.Earlier earlier) {
        return earlier == null ? "" : "\n\nThe learner's last version:\n" + earlier.text()
                + "\n\nCorrections you have given on this piece:\n" + earlier.corrections().stream()
                        .map(c -> c.original() + " -> " + c.corrected()).collect(Collectors.joining("\n"));
    }

    static String check(Language language) {
        String lang = language.displayName();
        return "You check a learner's corrections of the mistakes in their " + lang + " writing. Each item gives the "
                + "mistaken span, why it was wrong, the teacher's suggested fix and the learner's rewrite of that "
                + "span. \"ok\" is true when the rewrite fixes the mistake and is itself correct " + lang + " that "
                + "fits the sentence and keeps its meaning, even if it differs from the suggested fix; spelling and "
                + "accents count. To decide, put the rewrite back into its whole sentence in the text: a rewrite "
                + "that is right alone but leaves the sentence wrong is not ok, unless what is wrong is another "
                + "mistake elsewhere in the sentence. Reply with JSON: "
                + "{\"results\": [{\"index\": number, \"ok\": boolean}]}.";
    }

    static String rewrites(String text, List<WritingGrader.Rewrite> rewrites) {
        String items = rewrites.stream().map(r -> "index " + r.index() + ": mistake \"" + r.mistake().original()
                + "\" (" + r.mistake().explanation() + "); suggested fix \"" + r.mistake().corrected()
                + "\"; learner's rewrite \"" + r.text() + "\"").collect(Collectors.joining("\n"));
        return "Text:\n" + text + "\n\nRewrites to check:\n" + items;
    }
}
