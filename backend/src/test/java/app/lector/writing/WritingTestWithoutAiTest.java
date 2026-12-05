package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.TestApi;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {
        "test.database=writingnoai",
        "app.seed-samples=false",
        "app.openai.api-key="
})
@AutoConfigureMockMvc
class WritingTestWithoutAiTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @Test
    void startingATopicWorksWithoutAKey() throws Exception {
        TestApi api = new TestApi(mvc, json);
        JsonNode t = api.post(api.signupPro(), "/api/writing/tests", "{\"language\":\"es\",\"kind\":\"topic\"}", 201);
        assertThat(t.get("status").asString()).isEqualTo("draft");
        assertThat(PromptBank.load().topics("A1", "introduce"))
                .extracting(PromptBank.Prompt::situation).contains(t.get("prompt").asString());
    }

    @Test
    void writingIsSavedUngradedWithAnExplanation() throws Exception {
        TestApi api = new TestApi(mvc, json);
        String user = api.signupPro();
        long id = api.post(user, "/api/writing/tests", "{\"language\":\"fr\",\"kind\":\"free\"}", 201).get("id").asLong();
        JsonNode saved = api.post(user, "/api/writing/tests/" + id + "/submit",
                "{\"content\":\"" + "mot ".repeat(30).strip() + "\"}", 200);
        assertThat(saved.get("status").asString()).isEqualTo("ungraded");
        assertThat(saved.get("gradeError").asString()).contains("AI features are not configured").contains("OPENAI_API_KEY");
        assertThat(saved.has("grade")).isFalse();
        assertThat(saved.get("wordCount").asInt()).isEqualTo(30);
    }
}
