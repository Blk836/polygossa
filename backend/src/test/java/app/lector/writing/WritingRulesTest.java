package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.lector.token.Language;
import java.util.List;
import org.junit.jupiter.api.Test;

class WritingRulesTest {

    @Test
    void minimumFollowsTheDelfWritingTasks() {
        assertThat(List.of("A1", "A2", "B1", "B2", "C1", "C2").stream()
                .map(l -> WritingRules.minimum(l, Language.FR)).toList())
                .containsExactly(50, 80, 160, 250, 250, 250);
    }

    @Test
    void japaneseAndChineseCountCharactersAndNeedTwiceAsMany() {
        assertThat(WritingRules.unit(Language.JA)).isEqualTo("characters");
        assertThat(WritingRules.unit(Language.ZH)).isEqualTo("characters");
        assertThat(WritingRules.unit(Language.KO)).isEqualTo("words");
        assertThat(WritingRules.unit(Language.ES)).isEqualTo("words");
        assertThat(WritingRules.minimum("B1", Language.JA)).isEqualTo(320);
        assertThat(WritingRules.minimum("B1", Language.KO)).isEqualTo(160);
    }

    @Test
    void unknownLevelIsRejected() {
        assertThatThrownBy(() -> WritingRules.minimum("D1", Language.FR)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> WritingRules.minimum(null, Language.FR)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void countsWordsAsRunsOfLettersAndDigits() {
        assertThat(WritingRules.count("Je suis allé au marché, puis j'ai mangé.", Language.FR)).isEqualTo(9);
        assertThat(WritingRules.count("  Hola   mundo  \n 2026 ", Language.ES)).isEqualTo(3);
        assertThat(WritingRules.count("안녕하세요. 저는 학생이에요!", Language.KO)).isEqualTo(3);
        assertThat(WritingRules.count("— ... !!", Language.FR)).isZero();
        assertThat(WritingRules.count("", Language.FR)).isZero();
        assertThat(WritingRules.count(null, Language.FR)).isZero();
    }

    @Test
    void countsCjkCharactersIgnoringSpacesAndPunctuation() {
        assertThat(WritingRules.count("今日は、いい天気です。", Language.JA)).isEqualTo(9);
        assertThat(WritingRules.count("我 喜欢 咖啡！", Language.ZH)).isEqualTo(5);
    }

    @Test
    void freeWritingNeedsAboutASentence() {
        assertThat(WritingRules.freeMinimum(Language.FR)).isEqualTo(3);
        assertThat(WritingRules.freeMinimum(Language.JA)).isEqualTo(6);
    }

    @Test
    void everyLevelFromA1ToC1HasEightSkillsOfTenTopics() {
        PromptBank bank = PromptBank.load();
        assertThat(PromptBank.LEVELS).containsExactly("A1", "A2", "B1", "B2", "C1");
        for (String level : PromptBank.LEVELS) {
            assertThat(bank.skills(level)).hasSize(8);
            for (PromptBank.Skill skill : bank.skills(level)) {
                assertThat(skill.name()).isNotBlank();
                assertThat(skill.check()).hasSizeGreaterThan(20);
                assertThat(bank.topics(level, skill.key())).hasSize(10).allSatisfy(t -> {
                    assertThat(t.level()).isEqualTo(level);
                    assertThat(t.skill()).isEqualTo(skill.key());
                    assertThat(t.situation()).hasSizeGreaterThan(30);
                });
            }
        }
        assertThat(bank.prompt("A1-05").orElseThrow().skill()).isEqualTo("person");
        assertThat(bank.prompt("C2-01")).isEmpty();
    }
}

