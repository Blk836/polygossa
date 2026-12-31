package app.lector.writing;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;

public final class WritingLadder {

    public static final int PASSES_PER_SKILL = 2;

    public record Piece(String promptId, String level, Boolean pass, boolean review) {

        boolean passed() {
            return Boolean.TRUE.equals(pass);
        }
    }

    public record SkillProgress(String key, String name, int passed, int needed) {}

    public record Position(String level, boolean top, List<SkillProgress> skills) {}

    public record Next(PromptBank.Prompt prompt, boolean review) {}

    public record NextSkill(String level, String name, String about, boolean review) {}

    public record View(String level, boolean top, List<SkillProgress> skills, NextSkill next) {}

    private record Candidate(PromptBank.Skill skill, int passed, int lastPractised) {}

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
        return new Position(level, complete(skills), skills);
    }

    public static Next next(PromptBank bank, List<Piece> done) {
        Position p = position(bank, done);
        Candidate c = bank.skills(p.level()).stream()
                .map(s -> new Candidate(s, passes(bank, done, s), lastPractised(bank, done, s)))
                .min(Comparator.comparingInt(Candidate::passed).thenComparingInt(Candidate::lastPractised))
                .orElseThrow();
        return new Next(topicIn(bank, done, c.skill()), false);
    }

    public static View view(PromptBank bank, List<Piece> done, Next next) {
        Position p = position(bank, done);
        PromptBank.Prompt topic = next.prompt();
        PromptBank.Skill skill = bank.skill(topic.level(), topic.skill()).orElseThrow();
        return new View(p.level(), p.top(), p.skills(),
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
