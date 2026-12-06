package app.lector.user;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ApiTest;
import app.lector.TestApi;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@ApiTest
class ReviewInAnkiApiTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    private TestApi api;
    private String token;

    @BeforeEach
    void setUp() throws Exception {
        api = new TestApi(mvc, json);
        token = api.signupPro();
    }

    @Test
    void theSwitchIsOffToBeginWith() throws Exception {
        assertThat(api.get(token, "/api/me", 200).get("reviewInAnki").asBoolean()).isFalse();
    }

    @Test
    void theChoiceIsKept() throws Exception {
        assertThat(api.patch(token, "/api/me", "{\"reviewInAnki\":true}", 200).get("reviewInAnki").asBoolean()).isTrue();
        assertThat(api.get(token, "/api/me", 200).get("reviewInAnki").asBoolean()).isTrue();

        api.patch(token, "/api/me", "{\"reviewInAnki\":false}", 200);
        assertThat(api.get(token, "/api/me", 200).get("reviewInAnki").asBoolean()).isFalse();
    }

    @Test
    void otherSettingsLeaveTheSwitchAlone() throws Exception {
        api.patch(token, "/api/me", "{\"reviewInAnki\":true}", 200);
        api.patch(token, "/api/me", "{\"displayName\":\"Ana\"}", 200);
        assertThat(api.get(token, "/api/me", 200).get("reviewInAnki").asBoolean()).isTrue();
    }

    @Test
    void aReviewsGoalGivesWayToReadingAndComesBack() throws Exception {
        api.patch(token, "/api/me", "{\"dailyGoal\":{\"kind\":\"reviews\",\"target\":20}}", 200);

        JsonNode goal = api.patch(token, "/api/me", "{\"reviewInAnki\":true}", 200).get("dailyGoal");
        assertThat(goal.get("kind").asString()).isEqualTo("words_read");

        goal = api.patch(token, "/api/me", "{\"reviewInAnki\":false}", 200).get("dailyGoal");
        assertThat(goal.get("kind").asString()).isEqualTo("reviews");
        assertThat(goal.get("target").asInt()).isEqualTo(20);
    }

    @Test
    void aReadingGoalIsUntouched() throws Exception {
        api.patch(token, "/api/me", "{\"dailyGoal\":{\"kind\":\"minutes_read\",\"target\":30}}", 200);
        JsonNode goal = api.patch(token, "/api/me", "{\"reviewInAnki\":true}", 200).get("dailyGoal");
        assertThat(goal.get("kind").asString()).isEqualTo("minutes_read");
        assertThat(goal.get("target").asInt()).isEqualTo(30);
    }
}
