package app.lector;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@ApiTest
class PhotoBesideNamesApiTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    TestApi api;
    String ana;
    String ben;
    String anaPhoto;

    @BeforeEach
    void setUp() throws Exception {
        api = new TestApi(mvc, json);
        ana = api.signup();
        ben = api.signup();
        anaPhoto = api.send(multipart("/api/me/photo").file(new MockMultipartFile("file", "a.png", "image/png",
                ProfilePhotoApiTest.image("png", 4))), ana, 200).get("photoUrl").asString();
    }

    private static void hasPhoto(JsonNode person, String url) {
        assertThat(person.get("photoUrl").asString()).isEqualTo(url);
    }

    private static void hasNoPhoto(JsonNode person) {
        assertThat(person.has("photoUrl")).isTrue();
        assertThat(person.get("photoUrl").isNull()).isTrue();
    }

    @Test
    void aSharedTextCarriesItsOwnersPhotoInTheReaderAndExplore() throws Exception {
        String title = "Photo " + UUID.randomUUID();
        long id = api.post(ana, "/api/texts", "{\"title\":\"" + title + "\",\"language\":\"es\",\"content\":\"Hola.\","
                + "\"isPublic\":true}", 201).get("id").asLong();
        hasPhoto(api.get(ben, "/api/texts/" + id, 200).get("text").get("owner"), anaPhoto);

        JsonNode items = api.send(get("/api/library").param("language", "es").param("q", title), ben, 200).get("items");
        assertThat(items).hasSize(1);
        hasPhoto(items.get(0).get("owner"), anaPhoto);

        long bens = api.createText(ben, "es", "Hola.", false);
        hasNoPhoto(api.get(ben, "/api/texts/" + bens, 200).get("text").get("owner"));
    }

    @Test
    void aSharedPlaylistCarriesItsOwnersPhoto() throws Exception {
        long p = PlaylistApiTest.create(api, ana, "Photo list", "fr");
        api.put(ana, "/api/playlists/" + p + "/items/" + api.createText(ana, "fr", "Un.", true), "", 204);
        api.patch(ana, "/api/playlists/" + p, "{\"isPublic\":true}", 200);
        hasPhoto(api.get(ben, "/api/playlists/" + p, 200).get("playlist").get("owner"), anaPhoto);
    }
}
