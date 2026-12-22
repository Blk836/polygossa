package app.lector.dashboard;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ApiTest;
import app.lector.TestApi;
import app.lector.token.Language;
import app.lector.vocab.VocabularyEntry;
import app.lector.vocab.VocabularyRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@ApiTest
class BaseWordsProgressApiTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @Autowired
    VocabularyRepository vocabulary;

    @Autowired
    Clock clock;

    private TestApi api;
    private String user;
    private long userId;
    private ZoneId zone;
    private LocalDate today;

    @BeforeEach
    void setUp() throws Exception {
        api = new TestApi(mvc, json);
        user = api.signup();
        JsonNode me = api.get(user, "/api/me", 200);
        userId = me.get("id").asLong();
        zone = me.hasNonNull("timezone") ? ZoneId.of(me.get("timezone").asString()) : ZoneId.of("UTC");
        today = LocalDate.ofInstant(clock.instant(), zone);
    }

    private void knownDaysAgo(String term, String lemma, int daysAgo) throws Exception {
        api.post(user, "/api/vocabulary", "{\"language\":\"fr\",\"term\":\"" + term + "\",\"status\":\"known\""
                + (lemma == null ? "" : ",\"lemma\":\"" + lemma + "\"") + "}", 201);
        VocabularyEntry e = vocabulary.findByUserIdAndLanguageAndTerm(userId, Language.FR, term).orElseThrow();
        e.knownSince(today.minusDays(daysAgo).atTime(LocalTime.NOON).atZone(zone).toInstant());
        vocabulary.save(e);
    }

    private JsonNode dashboard() throws Exception {
        return api.get(user, "/api/dashboard?period=week", 200);
    }

    private static JsonNode frenchGrowth(JsonNode dashboard) {
        for (JsonNode g : dashboard.get("growth")) {
            if (g.get("language").asString().equals("fr")) {
                return g.get("known");
            }
        }
        throw new AssertionError("no French growth");
    }

    private static long valueDaysAgo(JsonNode growth, int daysAgo) {
        return growth.get(growth.size() - 1 - daysAgo).get("value").asLong();
    }

    @Test
    void theGrowthChartCountsBaseWords() throws Exception {
        knownDaysAgo("parle", "parler", 2);
        knownDaysAgo("parlons", "parler", 1);
        knownDaysAgo("sifflotons", "siffloter", 0);
        JsonNode growth = frenchGrowth(dashboard());
        assertThat(valueDaysAgo(growth, 2)).isEqualTo(1);
        assertThat(valueDaysAgo(growth, 1)).isEqualTo(1);
        assertThat(valueDaysAgo(growth, 0)).isEqualTo(2);
    }

    @Test
    void aBaseWordCountsFromTheDayItsFirstFormBecameKnown() throws Exception {
        knownDaysAgo("parlons", "parler", 8);
        knownDaysAgo("parle", "parler", 0);
        JsonNode growth = frenchGrowth(dashboard());
        assertThat(growth.get(0).get("value").asLong()).isEqualTo(1);
        assertThat(valueDaysAgo(growth, 0)).isEqualTo(1);
    }

    @Test
    void theChartEndsOnTheNumberInTheCard() throws Exception {
        knownDaysAgo("parle", "parler", 3);
        knownDaysAgo("parlons", "parler", 2);
        knownDaysAgo("beau", "beau", 1);
        knownDaysAgo("belle", "beau", 0);
        knownDaysAgo("maison", null, 0);
        JsonNode d = dashboard();
        long card = 0;
        for (JsonNode l : d.get("languages")) {
            if (l.get("language").asString().equals("fr")) {
                card = l.get("known").asLong();
            }
        }
        assertThat(card).isEqualTo(3);
        assertThat(valueDaysAgo(frenchGrowth(d), 0)).isEqualTo(card);
    }

    @Test
    void wordsLearnedCountsNewBaseWordsOnce() throws Exception {
        knownDaysAgo("parle", "parler", 20);
        knownDaysAgo("parlons", "parler", 1);
        knownDaysAgo("sifflotons", "siffloter", 1);
        knownDaysAgo("allons", "aller", 2);
        knownDaysAgo("allez", "aller", 0);
        JsonNode period = dashboard().get("period");
        assertThat(period.get("current").get("wordsKnown").asLong()).isEqualTo(2);
    }

    @Test
    void thePeriodBeforeCountsBaseWordsToo() throws Exception {
        knownDaysAgo("allons", "aller", 9);
        knownDaysAgo("allez", "aller", 8);
        knownDaysAgo("allait", "aller", 1);
        JsonNode period = dashboard().get("period");
        assertThat(period.get("previous").get("wordsKnown").asLong()).isEqualTo(1);
        assertThat(period.get("current").get("wordsKnown").asLong()).isZero();
    }

    @Test
    void aNewFormOfAKnownWordCountsInTheCalendarButNotAsLearned() throws Exception {
        knownDaysAgo("parle", "parler", 20);
        knownDaysAgo("parlez", "parler", 0);
        JsonNode d = dashboard();
        JsonNode days = d.get("activity").get("days");
        assertThat(days.get(days.size() - 1).get("wordsKnown").asLong()).isEqualTo(1);
        assertThat(d.get("period").get("current").get("wordsKnown").asLong()).isZero();
    }
}
