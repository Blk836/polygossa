package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

class WritingTopicsTest {

    private final PromptBank bank = PromptBank.load();

    private List<PromptBank.Prompt> all() {
        return PromptBank.LEVELS.stream().flatMap(l -> bank.skills(l).stream())
                .flatMap(s -> bank.topics(s.level(), s.key()).stream()).toList();
    }

    private String text(String id) {
        return bank.prompt(id).orElseThrow().situation();
    }

    @Test
    void skillsWithATargetStructureNameIt() {
        Map<String, String> expected = Map.ofEntries(
                Map.entry("A1|place", "there is / there are and prepositions of place"),
                Map.entry("A1|routine", "the present tense with times and frequency words"),
                Map.entry("A1|plans", "a near-future form"),
                Map.entry("A2|past", "past tenses with sequence words"),
                Map.entry("A2|compare", "comparatives and superlatives"),
                Map.entry("A2|directions", "imperatives"),
                Map.entry("A2|then-now", "a habitual past form (such as \"used to\" or the imperfect)"),
                Map.entry("B1|reported", "reported speech with its tense changes"),
                Map.entry("B1|hopes", "conditional sentences"),
                Map.entry("B2|hypothetical", "present and past conditionals"),
                Map.entry("B2|narrative", "a past-before-the-past form (such as the pluperfect)"));
        for (String level : PromptBank.LEVELS) {
            for (PromptBank.Skill s : bank.skills(level)) {
                assertThat(s.structure()).as(level + "|" + s.key()).isEqualTo(expected.get(level + "|" + s.key()));
            }
        }
    }

    @Test
    void noA1TopicNeedsThePastTense() {
        Pattern past = Pattern.compile("\\b(was|were|saw|ate|did|looked|taught|went|had)\\b");
        assertThat(all()).filteredOn(t -> t.level().equals("A1"))
                .noneMatch(t -> past.matcher(t.situation()).find());
    }

    @Test
    void everyTopicSpellsOutWhatToCover() {
        assertThat(all()).allSatisfy(t -> assertThat(t.situation()).as(t.id()).containsAnyOf(":", ", ", " and "));
        assertThat(all()).noneMatch(t -> t.situation().endsWith("Discuss."));
    }

    @Test
    void topicsPractiseTheSkillTheyAreFiledUnder() {
        for (String id : List.of("B2-01", "B2-03", "B2-06")) {
            assertThat(text(id)).as(id).containsAnyOf("both sides", "for and against");
        }
        assertThat(text("B2-02")).contains("objection");
        assertThat(text("C1-03")).doesNotContain("compensation").contains("protecting the friendship");
        assertThat(text("C1-06")).startsWith("Summarise");
    }

    @Test
    void noNearDuplicateTopics() {
        assertThat(text("B2-04")).doesNotContain("decision");
        assertThat(text("C1-03")).doesNotContain("train");
    }

    @Test
    void popularSubjectsAppearInAtMostTwoTopicsFromB2Up() {
        Map<String, Pattern> subjects = Map.of(
                "car-free centres", Pattern.compile("cars? (from|were banned)|car-free|banning cars"),
                "four-day week", Pattern.compile("four-day|four days a week|shorter working week"),
                "working from home", Pattern.compile("from home|remote work"),
                "tourism", Pattern.compile("touris"),
                "renting or buying", Pattern.compile("\\brent(ing)?\\b.*\\bbuy"));
        List<PromptBank.Prompt> upper = all().stream().filter(t -> t.level().equals("B2") || t.level().equals("C1"))
                .toList();
        subjects.forEach((name, p) -> assertThat(upper).as(name)
                .filteredOn(t -> p.matcher(t.situation().toLowerCase()).find()).hasSizeLessThanOrEqualTo(2));
    }

    @Test
    void rewordedTopicsKeepTheirIdAndSkill() {
        Map<String, String> skills = Map.of("A1-02", "messages", "A1-04", "place", "A1-person-04", "person",
                "B2-01", "argue", "B2-02", "persuade", "B2-04", "narrative", "C1-03", "diplomatic",
                "C1-06", "evaluate");
        skills.forEach((id, skill) -> assertThat(bank.prompt(id).orElseThrow().skill()).as(id).isEqualTo(skill));
    }

    @Test
    void everyTopicHasItsOwnShortName() {
        assertThat(all()).hasSize(400).allSatisfy(t ->
                assertThat(t.name()).as(t.id()).isNotBlank().hasSizeLessThanOrEqualTo(40).doesNotEndWith("."));
        assertThat(all().stream().map(t -> t.name().toLowerCase()).toList()).doesNotHaveDuplicates();
        assertThat(bank.prompt("A1-person-02").orElseThrow().name()).isEqualTo("Your best friend");
    }

    @Test
    void everySkillSaysWhatItPractisesInOnePlainSentence() {
        List<PromptBank.Skill> skills = PromptBank.LEVELS.stream().flatMap(l -> bank.skills(l).stream()).toList();
        assertThat(skills).hasSize(40).allSatisfy(s ->
                assertThat(s.about()).as(s.level() + "|" + s.key()).matches("[A-Z][^.!?]*\\.").hasSizeBetween(30, 130));
        assertThat(skills.stream().map(PromptBank.Skill::about).toList()).doesNotHaveDuplicates();
    }
}
