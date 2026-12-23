package app.lector;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.progress.ReadingProgressRepository;
import app.lector.text.AudioAligner.WordTiming;
import app.lector.text.ElisionBackfill;
import app.lector.text.Text;
import app.lector.text.TextRepository;
import app.lector.token.Token;
import app.lector.vocab.ElidedWords;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@ApiTest
class ElidedWordsApiTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    TextRepository texts;

    @Autowired
    ReadingProgressRepository progress;

    @Autowired
    ElisionBackfill backfill;

    @Autowired
    ElidedWords merge;

    @Autowired
    TransactionTemplate tx;

    TestApi api;
    String token;
    long user;

    @BeforeEach
    void setUp() throws Exception {
        api = new TestApi(mvc, json);
        token = api.signup();
        user = api.get(token, "/api/me", 200).get("id").asLong();
    }

    private JsonNode save(String term, String status) throws Exception {
        return api.post(token, "/api/vocabulary", "{\"language\":\"fr\",\"term\":\"" + term + "\",\"displayTerm\":\""
                + term + "\",\"status\":\"" + status + "\"}", 201);
    }

    private Map<String, String> words() throws Exception {
        Map<String, String> out = new LinkedHashMap<>();
        for (JsonNode e : api.get(token, "/api/vocabulary?size=500&sort=alpha&language=fr", 200).get("items")) {
            out.put(e.get("term").asString(), e.get("status").asString());
        }
        return out;
    }

    private JsonNode entry(String term) throws Exception {
        for (JsonNode e : api.get(token, "/api/vocabulary?size=500&language=fr", 200).get("items")) {
            if (e.get("term").asString().equals(term)) {
                return e;
            }
        }
        throw new AssertionError("no saved word " + term);
    }

    private static Map<String, String> keys(JsonNode detail) {
        Map<String, String> out = new LinkedHashMap<>();
        for (JsonNode t : detail.get("tokens")) {
            if (t.get("word").asBoolean()) {
                out.put(t.get("text").asString(), t.get("normalized").asString());
            }
        }
        return out;
    }

    // --- Reading and saving ---

    @Test
    void savingAnElidedFormSavesTheBaseWord() throws Exception {
        JsonNode saved = save("d'écriture", "learning");

        assertThat(saved.get("term").asString()).isEqualTo("écriture");
        assertThat(saved.get("displayTerm").asString()).isEqualTo("écriture");
        assertThat(words()).containsExactly(Map.entry("écriture", "learning"));
    }

    @Test
    void everyElidedFormInATextTakesTheBaseWordsStatus() throws Exception {
        save("écriture", "learning");
        long id = api.createText(token, "fr", "L'écriture, d'écriture et écriture.", false);

        JsonNode detail = api.get(token, "/api/texts/" + id, 200);

        assertThat(keys(detail)).containsEntry("L'écriture", "écriture").containsEntry("d'écriture", "écriture");
        assertThat(detail.get("statuses").get("écriture").asString()).isEqualTo("learning");
    }

    @Test
    void changingAnElidedFormsStatusChangesTheBaseWord() throws Exception {
        save("écriture", "learning");

        save("l'écriture", "known");

        assertThat(words()).containsExactly(Map.entry("écriture", "known"));
    }

    @Test
    void turningThePageMarksTheBaseWordKnown() throws Exception {
        long id = api.createText(token, "fr", "Un atelier d'écriture.", false);

        api.post(token, "/api/texts/" + id + "/complete", "{}", 200);

        assertThat(words()).containsEntry("écriture", "known").doesNotContainKey("d'écriture");
        assertThat(entry("écriture").get("displayTerm").asString()).isEqualTo("écriture");
    }

    @Test
    void aTextsWordCountsCountTheFormsAsOneWord() throws Exception {
        long id = api.createText(token, "fr", "Écriture, l'écriture et d'écriture.", false);

        assertThat(api.get(token, "/api/texts/" + id, 200).get("text").get("uniqueWordCount").asInt()).isEqualTo(2);
    }

    @Test
    void savedPhrasesStillHighlight() throws Exception {
        api.post(token, "/api/vocabulary", "{\"language\":\"fr\",\"term\":\"le pouvoir d'achat\",\"displayTerm\":"
                + "\"le pouvoir d'achat\",\"kind\":\"phrase\",\"status\":\"learning\"}", 201);
        long id = api.createText(token, "fr", "Le pouvoir d'achat baisse.", false);

        JsonNode phrases = api.get(token, "/api/texts/" + id, 200).get("phrases");

        assertThat(phrases.valueStream().map(p -> p.get("term").asString())).containsExactly("le pouvoir d'achat");
    }

    @Test
    void searchingForAnElidedFormFindsTheBaseWord() throws Exception {
        save("écriture", "learning");

        JsonNode found = api.get(token, "/api/vocabulary?language=fr&q=d'écriture", 200).get("items");

        assertThat(found.valueStream().map(e -> e.get("term").asString())).containsExactly("écriture");
    }

    @Test
    void setPhrasesAndPronounsStayTheirOwnWord() throws Exception {
        save("d'accord", "known");
        save("m'attendais", "learning");
        save("c'est", "known");

        assertThat(words()).containsOnlyKeys("c'est", "d'accord", "m'attendais");
    }

    // --- Texts imported before the change ---

    private void makeLegacyKeys(long id) {
        tx.executeWithoutResult(status -> {
            Text text = texts.findById(id).orElseThrow();
            List<Token> old = new ArrayList<>();
            for (Token t : json.readValue(text.getTokensJson(), new tools.jackson.core.type.TypeReference<List<Token>>() {})) {
                old.add(t.word() ? new Token(t.index(), t.text(), true, t.text().toLowerCase(), null, null,
                        t.sentence()) : t);
            }
            text.setTokensJson(json.writeValueAsString(old));
            text.setTimingsJson(json.writeValueAsString(List.of(new WordTiming(0, 0, 100), new WordTiming(2, 100, 200),
                    new WordTiming(4, 200, 300))));
            text.setUniqueWordCount(9);
            texts.save(text);
        });
    }

    @Test
    void textsImportedBeforeTheChangeLinkToo() throws Exception {
        save("écriture", "learning");
        long id = api.createText(token, "fr", "L'écriture d'écriture écriture.", false);
        makeLegacyKeys(id);
        api.post(token, "/api/texts/" + id + "/progress", "{\"position\":2}", 200);
        assertThat(keys(api.get(token, "/api/texts/" + id, 200))).containsEntry("d'écriture", "d'écriture");

        backfill.run(null);

        JsonNode detail = api.get(token, "/api/texts/" + id, 200);
        assertThat(keys(detail)).containsEntry("L'écriture", "écriture").containsEntry("d'écriture", "écriture");
        assertThat(detail.get("text").get("uniqueWordCount").asInt()).isEqualTo(1);
        String timings = tx.execute(s -> texts.findById(id).orElseThrow().getTimingsJson());
        assertThat(timings).isEqualTo(json.writeValueAsString(List.of(new WordTiming(0, 0, 100), new WordTiming(2, 100, 200),
                        new WordTiming(4, 200, 300))));
        Integer position = tx.execute(s -> progress.findForText(id).getFirst().getPosition());
        assertThat(position).isEqualTo(2);
    }

    // --- Merging words saved before the change ---

    private long legacy(String term, String status) {
        return jdbc.queryForObject("""
                insert into vocabulary_entries (ease_factor, interval_days, lapses, repetitions, created_at, updated_at,
                    user_id, display_term, term, kind, language, status, known_at)
                values (2.5, 0, 0, 0, now(), now(), ?, ?, ?, 'WORD', 'FR', ?,
                    case when ? = 'KNOWN' then now() end) returning id""",
                Long.class, user, term, term, status.toUpperCase(), status.toUpperCase());
    }

    private Map<String, String> savedAfterMerge() throws Exception {
        merge.run(null);
        return words();
    }

    @Test
    void elidedFormsSavedBeforeTheChangeMergeIntoTheBaseWord() throws Exception {
        legacy("l'écriture", "learning");
        legacy("d'écriture", "known");

        assertThat(savedAfterMerge()).containsExactly(Map.entry("écriture", "learning"));
        assertThat(entry("écriture").get("displayTerm").asString()).isEqualTo("écriture");
        assertThat(savedAfterMerge()).containsExactly(Map.entry("écriture", "learning"));
    }

    @ParameterizedTest
    @CsvSource({
            "écriture=known;l'écriture=learning, learning",
            "écriture=learning;d'écriture=known, learning",
            "l'écriture=learning;d'écriture=known, learning",
            "écriture=known;l'écriture=ignored, known",
            "écriture=ignored;d'écriture=known, known",
            "l'écriture=ignored;d'écriture=ignored, ignored"
    })
    void whenTheFormsDisagreeLearningWinsThenKnownAndIgnoredOnlyIfEveryFormIs(String forms, String status)
            throws Exception {
        for (String form : forms.split(";")) {
            String[] parts = form.split("=");
            legacy(parts[0], parts[1]);
        }

        assertThat(savedAfterMerge()).containsExactly(Map.entry("écriture", status));
    }

    @Test
    void nothingIWroteIsLostInAMerge() throws Exception {
        legacy("écriture", "known");
        long elided = legacy("l'écriture", "known");
        jdbc.update("update vocabulary_entries set meaning = 'the writing', meaning_language = 'EN', note = 'mine' "
                + "where id = ?", elided);
        legacy("alphabet", "known");
        long other = legacy("l'alphabet", "known");
        jdbc.update("update vocabulary_entries set meaning = 'the alphabet', meaning_language = 'EN' where id = ?",
                other);
        jdbc.update("update vocabulary_entries set meaning = 'alphabet' , meaning_language = 'EN' "
                + "where user_id = ? and term = 'alphabet'", user);

        merge.run(null);

        assertThat(entry("écriture").get("meaning").asString()).isEqualTo("the writing");
        assertThat(entry("écriture").get("note").asString()).isEqualTo("mine");
        assertThat(entry("alphabet").get("meaning").asString()).isEqualTo("alphabet");
    }

    @Test
    void reviewHistoryFollowsTheWinningStatus() throws Exception {
        legacy("écriture", "known");
        long elided = legacy("l'écriture", "learning");
        jdbc.update("update vocabulary_entries set due_at = now() + interval '1 day', repetitions = 3, "
                + "interval_days = 6 where id = ?", elided);
        jdbc.update("insert into review_logs (card_id, card_type, rating, review_date, reviewed_at, user_id) "
                + "values (?, 'WORD', 'EASY', current_date, now(), ?)", elided, user);

        merge.run(null);

        long id = entry("écriture").get("id").asLong();
        assertThat(jdbc.queryForObject("select repetitions from vocabulary_entries where id = ?", Integer.class, id))
                .isEqualTo(3);
        assertThat(jdbc.queryForObject("select due_at > now() from vocabulary_entries where id = ?", Boolean.class, id))
                .isTrue();
        assertThat(jdbc.queryForObject("select count(*) from review_logs where card_id = ?", Integer.class, id))
                .isEqualTo(1);
    }

    private long deck() {
        return jdbc.queryForObject("insert into anki_decks (user_id, anki_deck_id, name, language, word_field) "
                + "values (?, ?, 'Deck', 'FR', 'Front') returning id", Long.class, user, System.nanoTime());
    }

    private void link(long entry, long deck) {
        jdbc.update("insert into anki_links (user_id, entry_id, deck_id, state) values (?, ?, ?, 'YOUNG')", user,
                entry, deck);
    }

    private List<Long> linkedDecks(String term) throws Exception {
        return jdbc.queryForList("select deck_id from anki_links where entry_id = ? order by deck_id", Long.class,
                entry(term).get("id").asLong());
    }

    @Test
    void ankiCardsMoveToTheBaseWord() throws Exception {
        long first = deck();
        long second = deck();
        long base = legacy("écriture", "known");
        long elided = legacy("l'écriture", "known");
        link(base, first);
        link(elided, first);
        link(elided, second);

        merge.run(null);

        assertThat(linkedDecks("écriture")).containsExactly(first, second);
    }

    @Test
    void formsThatStayTheirOwnWordAreNotMerged() throws Exception {
        for (String term : List.of("m'attendais", "attendais", "c'est", "est", "d'accord", "accord", "aujourd'hui")) {
            legacy(term, "known");
        }

        assertThat(savedAfterMerge()).containsOnlyKeys("accord", "attendais", "aujourd'hui", "c'est", "d'accord",
                "est", "m'attendais");
    }

    @Test
    void myKnownWordCountCountsEachWordOnce() throws Exception {
        legacy("écriture", "known");
        legacy("l'écriture", "known");
        legacy("d'écriture", "known");

        merge.run(null);

        assertThat(words()).hasSize(1);
    }

    @Test
    void timesMetCountsMoveToTheBaseWord() throws Exception {
        legacy("écriture", "known");
        jdbc.update("insert into word_counts (user_id, language, term, times) values (?, 'FR', 'écriture', 2), "
                + "(?, 'FR', 'l''écriture', 3), (?, 'FR', 'd''écriture', 4)", user, user, user);
        jdbc.update("insert into word_count_fills (user_id) values (?) on conflict do nothing", user);

        merge.run(null);

        assertThat(jdbc.queryForList("select term || '=' || times from word_counts where user_id = ? and language = 'FR'",
                String.class, user)).containsExactly("écriture=9");
    }
}
