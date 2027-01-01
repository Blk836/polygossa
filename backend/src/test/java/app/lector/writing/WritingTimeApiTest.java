package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ClockApiTest;
import app.lector.TestApi;
import app.lector.TestClock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@ClockApiTest
class WritingTimeApiTest {

    static final MutableClock CLOCK = TestClock.CLOCK;

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    private TestApi api;
    private String token;

    @BeforeEach
    void setUp() throws Exception {
        CLOCK.set(Instant.parse("2026-10-07T12:00:00Z"));
        api = new TestApi(mvc, json);
        token = api.signup();
    }

    private long piece() throws Exception {
        return api.post(token, "/api/writing/tests", "{\"language\":\"fr\",\"kind\":\"free\"}", 201).get("id").asLong();
    }

    private long sitting(long piece) throws Exception {
        return api.post(token, "/api/writing/tests/" + piece + "/sittings", "{}", 201).get("id").asLong();
    }

    private JsonNode beat(long sitting, long seconds) throws Exception {
        return api.post(token, "/api/writing/sittings/" + sitting + "/heartbeat", "{\"seconds\":" + seconds + "}", 200);
    }

    private void write(long piece, long minutes) throws Exception {
        long s = sitting(piece);
        for (long left = minutes * 60; left > 0; left -= 60) {
            CLOCK.advance(Duration.ofSeconds(60));
            beat(s, 60);
        }
    }

    private JsonNode get(long piece) throws Exception {
        return api.get(token, "/api/writing/tests/" + piece, 200);
    }

    private JsonNode dashboard(String period) throws Exception {
        return api.get(token, "/api/dashboard?period=" + period, 200);
    }

    @Test
    void activeTimeAddsUpOnThePiece() throws Exception {
        long id = piece();
        write(id, 6);
        JsonNode handedIn = api.post(token, "/api/writing/tests/" + id + "/submit",
                json.writeValueAsString(Map.of("content", "mot ".repeat(60))), 200);
        assertThat(handedIn.get("writingSeconds").asLong()).isEqualTo(360);
    }

    @Test
    void aDraftResumedNextDayCountsBothSittingsNotTheGap() throws Exception {
        long id = piece();
        write(id, 5);
        CLOCK.advance(Duration.ofDays(1));
        write(id, 7);
        assertThat(get(id).get("writingSeconds").asLong()).isEqualTo(12 * 60);
    }

    @Test
    void revisingAfterHandingInStillCounts() throws Exception {
        long id = piece();
        write(id, 8);
        api.post(token, "/api/writing/tests/" + id + "/submit",
                json.writeValueAsString(Map.of("content", "mot ".repeat(60))), 200);
        write(id, 3);
        assertThat(get(id).get("writingSeconds").asLong()).isEqualTo(11 * 60);
    }

    @Test
    void aCheckInCannotClaimMoreThanHasPassedNorMoreThanFiveMinutes() throws Exception {
        long id = piece();
        long s = sitting(id);
        CLOCK.advance(Duration.ofSeconds(20));
        assertThat(beat(s, 600).get("writingSeconds").asLong()).isEqualTo(25);
        CLOCK.advance(Duration.ofMinutes(30));
        assertThat(beat(s, 1800).get("writingSeconds").asLong()).isEqualTo(25 + 300);
        assertThat(beat(s, -50).get("writingSeconds").asLong()).isEqualTo(25 + 300);
    }

    @Test
    void aPieceWithNoTrackedTimeHasNoWritingTime() throws Exception {
        long id = piece();
        assertThat(get(id).has("writingSeconds")).isFalse();
        sitting(id);
        assertThat(get(id).has("writingSeconds")).isFalse();
    }

    @Test
    void someoneElsesPieceOrSittingCannotBeTimed() throws Exception {
        long id = piece();
        long s = sitting(id);
        String other = api.signup();
        api.post(other, "/api/writing/tests/" + id + "/sittings", "{}", 404);
        api.post(other, "/api/writing/sittings/" + s + "/heartbeat", "{\"seconds\":10}", 404);
    }

    @Test
    void pastWritingCardsCarryTheTime() throws Exception {
        long id = piece();
        write(id, 4);
        api.post(token, "/api/writing/tests/" + id + "/submit",
                json.writeValueAsString(Map.of("content", "mot ".repeat(60))), 200);
        JsonNode card = api.get(token, "/api/writing/history?language=fr", 200).get("pieces").get(0);
        assertThat(card.get("id").asLong()).isEqualTo(id);
        assertThat(card.get("writingSeconds").asLong()).isEqualTo(240);
    }

    @Test
    void theDashboardShowsWritingForThePeriodAndAllTime() throws Exception {
        long id = piece();
        write(id, 5);
        CLOCK.advance(Duration.ofDays(7));
        write(id, 20);
        JsonNode week = dashboard("week").get("period");
        assertThat(week.get("current").get("writingSeconds").asLong()).isEqualTo(20 * 60);
        assertThat(week.get("previous").get("writingSeconds").asLong()).isEqualTo(5 * 60);
        assertThat(dashboard("today").get("period").get("current").get("writingSeconds").asLong()).isEqualTo(20 * 60);
        assertThat(dashboard("week").get("totalWritingSeconds").asLong()).isEqualTo(25 * 60);
    }

    @Test
    void writingMinutesAloneDoNotMakeADayActive() throws Exception {
        write(piece(), 10);
        JsonNode d = dashboard("week");
        assertThat(d.get("activity").get("streak").get("activeToday").asBoolean()).isFalse();
        assertThat(d.get("activity").get("streak").get("current").asInt()).isZero();
        assertThat(d.get("period").get("current").get("activeDays").asInt()).isZero();
        assertThat(d.get("goal").get("done").asLong()).isZero();
    }
}
