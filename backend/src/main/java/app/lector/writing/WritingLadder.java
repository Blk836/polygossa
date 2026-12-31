package app.lector.writing;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

public final class WritingLadder {

    public static final int PASSES_PER_SKILL = 2;
    public static final int REVIEW_EVERY = 5;

    public record Piece(String promptId, String level, Boolean pass, boolean review) {

        boolean passed() {
            return Boolean.TRUE.equals(pass);
        }
    }

    public record SkillProgress(String key, String name, int passed, int needed) {}

    public record Revisit(String level, String key, String name) {}

    public record Position(String level, boolean top, List<SkillProgress> skills, List<Revisit> revisit) {}

    public record Next(PromptBank.Prompt prompt, boolean review) {}

    public record NextSkill(String level, String name, String about, boolean review) {}

    public record View(String level, boolean top, List<SkillProgress> skills, List<Revisit> revisit, NextSkill next) {}

    private record Candidate(PromptBank.Skill skill, int passed, int lastPractised, boolean revisit) {}

    private WritingLadder() {}

    public static Position position(PromptBank bank, List<Piece> done) {
        String level = PromptBank.LEVELS.getLast();
        for (String l : PromptBank.LEVELS) {
            if (!complete(progress(bank, done, l))) {
                level = l;
                break;
            }
        }
        List<SkillProgress> skills = progress(bank, done, level);
        return new Position(level, complete(skills), skills, revisit(bank, done, level));
    }

    public static Next next(PromptBank bank, List<Piece> done) {
        Position p = position(bank, done);
        if (reviewDue(done, p.level())) {
            Candidate c = lowerSkills(bank, done, p).getFirst();
            return new Next(topicIn(bank, done, c.skill()), true);
        }
        Candidate c = bank.skills(p.level()).stream()
                .map(s -> new Candidate(s, passes(bank, done, s), lastPractised(bank, done, s), false))
                .min(Comparator.comparingInt(Candidate::passed).thenComparingInt(Candidate::lastPractised))
                .orElseThrow();
        return new Next(topicIn(bank, done, c.skill()), false);
    }

    public static View view(PromptBank bank, List<Piece> done, Next next) {
        Position p = position(bank, done);
        PromptBank.Prompt topic = next.prompt();
        PromptBank.Skill skill = bank.skill(topic.level(), topic.skill()).orElseThrow();
        return new View(p.level(), p.top(), p.skills(), p.revisit(),
                new NextSkill(skill.level(), skill.name(), skill.about(), next.review()));
    }

    private static boolean complete(List<SkillProgress> skills) {
        return skills.stream().allMatch(s -> s.passed() >= s.needed());
    }

    public static List<SkillProgress> progress(PromptBank bank, List<Piece> done, String level) {
        return bank.skills(level).stream().map(s -> new SkillProgress(s.key(), s.name(),
                Math.min(PASSES_PER_SKILL, passes(bank, done, s)), PASSES_PER_SKILL)).toList();
    }

    private static int passes(PromptBank bank, List<Piece> done, PromptBank.Skill skill) {
        return (int) done.stream().filter(p -> !p.review() && p.passed() && in(bank, p, skill)).count();
    }

    private static boolean in(PromptBank bank, Piece piece, PromptBank.Skill skill) {
        return skill.level().equals(piece.level())
                && bank.prompt(piece.promptId()).map(t -> t.skill().equals(skill.key())).orElse(false);
    }

    private static int lastPractised(PromptBank bank, List<Piece> done, PromptBank.Skill skill) {
        for (int i = done.size() - 1; i >= 0; i--) {
            if (in(bank, done.get(i), skill)) {
                return i;
            }
        }
        return -1;
    }

    private static boolean reviewDue(List<Piece> done, String level) {
        if (PromptBank.LEVELS.indexOf(level) == 0) {
            return false;
        }
        int sinceReview = 0;
        for (int i = done.size() - 1; i >= 0 && !done.get(i).review(); i--) {
            if (done.get(i).level().equals(level)) {
                sinceReview++;
            }
        }
        return sinceReview >= REVIEW_EVERY - 1;
    }

    private static List<Revisit> revisit(PromptBank bank, List<Piece> done, String level) {
        List<Revisit> out = new ArrayList<>();
        for (String lower : PromptBank.LEVELS.subList(0, PromptBank.LEVELS.indexOf(level))) {
            for (PromptBank.Skill skill : bank.skills(lower)) {
                if (needsRevisit(bank, done, skill)) {
                    out.add(new Revisit(lower, skill.key(), skill.name()));
                }
            }
        }
        return out;
    }

    private static boolean needsRevisit(PromptBank bank, List<Piece> done, PromptBank.Skill skill) {
        Piece last = null;
        for (Piece p : done) {
            if (p.review() && p.pass() != null && in(bank, p, skill)) {
                last = p;
            }
        }
        return last != null && !last.passed();
    }

    private static List<Candidate> lowerSkills(PromptBank bank, List<Piece> done, Position p) {
        List<String> revisit = p.revisit().stream().map(r -> r.level() + "|" + r.key()).toList();
        return PromptBank.LEVELS.subList(0, PromptBank.LEVELS.indexOf(p.level())).stream()
                .flatMap(l -> bank.skills(l).stream())
                .map(s -> new Candidate(s, 0, lastPractised(bank, done, s), revisit.contains(s.level() + "|" + s.key())))
                .sorted(Comparator.comparing((Candidate c) -> !c.revisit()).thenComparingInt(Candidate::lastPractised))
                .toList();
    }

    private static PromptBank.Prompt topicIn(PromptBank bank, List<Piece> done, PromptBank.Skill skill) {
        List<PromptBank.Prompt> topics = bank.topics(skill.level(), skill.key());
        return topics.stream().filter(t -> lastDone(done, t) < 0).findFirst()
                .orElseGet(() -> topics.stream().min(Comparator.comparingInt(t -> lastDone(done, t))).orElseThrow());
    }

    private static int lastDone(List<Piece> done, PromptBank.Prompt topic) {
        for (int i = done.size() - 1; i >= 0; i--) {
            if (Objects.equals(done.get(i).promptId(), topic.id())) {
                return i;
            }
        }
        return -1;
    }
}
