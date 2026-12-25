package app.lector;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@ApiTest
class FriendsAndFamilyApiTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    private TestApi api;

    @BeforeEach
    void setUp() {
        api = new TestApi(mvc, json);
    }

    @Test
    void aNewAccountLearnsFrench() throws Exception {
        JsonNode me = api.get(api.signup(), "/api/me", 200);
        assertThat(me.get("targetLanguage").asString()).isEqualTo("fr");
    }

    @Test
    void meSaysNothingAboutPlans() throws Exception {
        JsonNode me = api.get(api.signup(), "/api/me", 200);
        assertThat(me.has("plan")).isFalse();
    }

    @Test
    void aNewAccountCanReview() throws Exception {
        api.get(api.signup(), "/api/review/queue", 200);
    }

    @Test
    void importsAreNeitherCappedNorRateLimited() throws Exception {
        String user = api.signup();
        for (int i = 0; i < 70; i++) {
            api.createText(user, "fr", "Bonjour numéro " + i + ".", false);
        }
    }

    @Test
    void savedWordsAreNotCapped() throws Exception {
        String user = api.signup();
        for (int i = 0; i < 600; i++) {
            api.post(user, "/api/vocabulary", "{\"language\":\"fr\",\"term\":\"mot" + i + "\"}", 201);
        }
        assertThat(api.get(user, "/api/vocabulary?language=fr&status=learning", 200).get("total").asInt())
                .isEqualTo(600);
    }

    @Test
    void lookupsAreNotRateLimited() throws Exception {
        String user = api.signup();
        for (int i = 0; i < 200; i++) {
            api.get(user, "/api/dictionary?language=fr&term=mot" + i, 200);
        }
    }

    @Test
    void theDailyGoalCanBeReviewsWithoutAnki() throws Exception {
        String user = api.signup();
        JsonNode me = api.patch(user, "/api/me", "{\"dailyGoal\":{\"kind\":\"reviews\",\"target\":20}}", 200);
        assertThat(me.get("dailyGoal").get("kind").asString()).isEqualTo("reviews");
    }

    @Test
    void theRemovedServicesAreGone() throws Exception {
        String user = api.signup();
        api.get(user, "/api/billing", 404);
        api.post(user, "/api/me/plan", "{\"tier\":\"PRO\"}", 404);
        api.get(user, "/api/plans", 404);
        api.get(user, "/api/classes", 404);
        api.get(user, "/api/forum/threads", 404);
        api.get(user, "/api/me/export", 404);
        api.delete(user, "/api/me", 405);
        api.post(user, "/api/me/sign-out-everywhere", "{}", 404);
        api.post(user, "/api/auth/cognito", "{\"idToken\":\"x\"}", 404);
    }
}
