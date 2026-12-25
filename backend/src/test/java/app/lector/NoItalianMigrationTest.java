package app.lector;

import static org.assertj.core.api.Assertions.assertThat;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class NoItalianMigrationTest {

    private static final String LAST_WITH_ITALIAN = "32";
    private static final String NO_ITALIAN = "33";

    private String db;
    private JdbcTemplate jdbc;

    @BeforeEach
    void setUp() {
        db = TestDatabases.newDatabase("noitalian");
        flyway(LAST_WITH_ITALIAN).migrate();
        jdbc = new JdbcTemplate(TestDatabases.dataSource(db));
    }

    private Flyway flyway(String target) {
        return Flyway.configure().dataSource(TestDatabases.dataSource(db)).target(target).load();
    }

    private long user(String email, String target, String nativeLanguage) {
        return jdbc.queryForObject("""
                insert into users (daily_review_goal, created_at, display_name, email, password_hash, tier, timezone,
                    target_language, native_language)
                values (20, now(), 'Ana', ?, 'x', 'FREE', 'UTC', ?, ?) returning id""", Long.class, email, target,
                nativeLanguage);
    }

    private long text(long owner, String language) {
        long body = jdbc.queryForObject("insert into text_bodies (content, tokens_json) values ('x', '[]') returning id",
                Long.class);
        return jdbc.queryForObject("""
                insert into texts (title, language, owner_id, body_id, is_public, created_at, word_count,
                    unique_word_count)
                values ('T', ?, ?, ?, false, now(), 1, 1) returning id""", Long.class, language, owner,
                body);
    }

    private long word(long owner, String language, String term) {
        return jdbc.queryForObject("""
                insert into vocabulary_entries (ease_factor, interval_days, lapses, repetitions, created_at,
                    updated_at, user_id, display_term, term, kind, language, status)
                values (2.5, 0, 0, 0, now(), now(), ?, ?, ?, 'WORD', ?, 'LEARNING') returning id""", Long.class, owner,
                term, term, language);
    }

    private int count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Integer.class, args);
    }

    @Test
    void storedItalianIsDeletedAndNothingElseIsTouched() {
        long ana = user("ana@example.com", "FR", "EN");
        long italian = text(ana, "IT");
        long french = text(ana, "FR");
        jdbc.update("insert into reading_progress (completed, percent, position, updated_at, text_id, user_id) "
                + "values (false, 0, 0, now(), ?, ?), (false, 0, 0, now(), ?, ?)", italian, ana, french, ana);
        long playlist = jdbc.queryForObject("insert into playlists (owner_id, title, language, is_public, created_at, "
                + "updated_at) values (?, 'P', 'IT', false, now(), now()) returning id", Long.class, ana);
        jdbc.update("insert into playlist_items (playlist_id, text_id, position) values (?, ?, 0)", playlist, italian);
        long parola = word(ana, "IT", "parola");
        word(ana, "FR", "mot");
        jdbc.update("update vocabulary_entries set source_text_id = ? where id = ?", italian, parola);
        jdbc.update("insert into word_counts (user_id, language, term, times) values (?, 'IT', 'parola', 1), "
                + "(?, 'FR', 'mot', 1)", ana, ana);

        flyway("latest").migrate();

        assertThat(count("select count(*) from texts where language = 'IT'")).isZero();
        assertThat(count("select count(*) from vocabulary_entries where language = 'IT'")).isZero();
        assertThat(count("select count(*) from playlists where language = 'IT'")).isZero();
        assertThat(count("select count(*) from word_counts where language = 'IT'")).isZero();
        assertThat(count("select count(*) from reading_progress where text_id = ?", italian)).isZero();
        assertThat(count("select count(*) from texts where id = ?", french)).isEqualTo(1);
        assertThat(count("select count(*) from reading_progress where text_id = ?", french)).isEqualTo(1);
        assertThat(count("select count(*) from vocabulary_entries where term = 'mot'")).isEqualTo(1);
        assertThat(count("select count(*) from word_counts where term = 'mot'")).isEqualTo(1);
    }

    @Test
    void aLearnerOfItalianIsAskedToChooseAgain() {
        long ben = user("ben@example.com", "IT", "EN");

        flyway(NO_ITALIAN).migrate();

        assertThat(jdbc.queryForObject("select target_language from users where id = ?", String.class, ben)).isNull();
    }

    @Test
    void aNativeItalianSpeakerBecomesEnglish() {
        long cara = user("cara@example.com", "FR", "IT");
        long saved = word(cara, "FR", "maison");
        jdbc.update("update vocabulary_entries set meaning = 'casa', meaning_language = 'IT' where id = ?", saved);

        flyway("latest").migrate();

        assertThat(jdbc.queryForObject("select native_language from users where id = ?", String.class, cara))
                .isEqualTo("EN");
        assertThat(jdbc.queryForObject("select meaning from vocabulary_entries where id = ?", String.class, saved))
                .isNull();
    }
}
