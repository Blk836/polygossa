package app.lector.vocab;

import app.lector.token.Elisions;
import app.lector.token.Language;
import app.lector.token.TokenizationService;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class ElidedWords implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ElidedWords.class);

    private static final List<String> CARRIED = List.of("definition", "note", "tags", "lemma", "part_of_speech",
            "pronunciation", "example", "context_sentence", "source_text_id");

    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;

    public ElidedWords(JdbcTemplate jdbc, PlatformTransactionManager transactions) {
        this.jdbc = jdbc;
        this.tx = new TransactionTemplate(transactions);
    }

    private record Form(long id, long user, String term, String display, WordStatus status, Timestamp updated) {

        int rank() {
            return switch (status) {
                case LEARNING -> 3;
                case KNOWN -> 2;
                case IGNORED -> 1;
            };
        }
    }

    private record Family(long user, String key) {}

    @Override
    public void run(ApplicationArguments args) {
        Map<Family, List<Form>> families = new LinkedHashMap<>();
        jdbc.query("select id, user_id, term, display_term, status, updated_at from vocabulary_entries "
                + "where language = 'FR' and kind = 'WORD' and term ~ ? order by id", rs -> {
                    Form form = new Form(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4),
                            WordStatus.valueOf(rs.getString(5)), rs.getTimestamp(6));
                    families.computeIfAbsent(new Family(form.user(), key(form.term())), f -> new ArrayList<>())
                            .add(form);
                }, Elisions.frenchTermPattern());
        int merged = 0;
        for (var family : families.entrySet()) {
            try {
                tx.executeWithoutResult(status -> merge(family.getKey(), family.getValue()));
                merged++;
            } catch (RuntimeException e) {
                log.warn("Could not merge the elided forms of {}: {}", family.getKey().key(), e.getMessage());
            }
        }
        int counts = rekeyWordCounts();
        if (merged > 0 || counts > 0) {
            log.info("Merged the elided forms of {} saved word(s) and {} times-met count(s)", merged, counts);
        }
    }

    private static String key(String term) {
        return TokenizationService.normalize(term, Language.FR);
    }

    private void merge(Family family, List<Form> elided) {
        List<Form> forms = new ArrayList<>(elided);
        Form base = jdbc.query("select id, user_id, term, display_term, status, updated_at from vocabulary_entries "
                + "where user_id = ? and language = 'FR' and term = ?", (rs, n) -> new Form(rs.getLong(1),
                rs.getLong(2), rs.getString(3), rs.getString(4), WordStatus.valueOf(rs.getString(5)),
                rs.getTimestamp(6)), family.user(), family.key()).stream().findFirst().orElse(null);
        if (base != null) {
            forms.add(base);
        }
        Form winner = forms.stream().max(Comparator.comparingInt(Form::rank)
                .thenComparing(f -> f == base)
                .thenComparing(Form::updated)).orElseThrow();
        Form survivor = base != null ? base : winner;
        List<Form> others = forms.stream().filter(f -> f != survivor).toList();
        List<Form> byPreference = others.stream().sorted(Comparator.comparing((Form f) -> f != winner)
                .thenComparing(Form::updated, Comparator.reverseOrder())).toList();
        if (winner != survivor) {
            jdbc.update("""
                    update vocabulary_entries s set status = w.status, known_at = w.known_at, due_at = w.due_at,
                        ease_factor = w.ease_factor, interval_days = w.interval_days, lapses = w.lapses,
                        last_reviewed_at = w.last_reviewed_at, repetitions = w.repetitions,
                        set_aside_at = w.set_aside_at
                    from vocabulary_entries w where s.id = ? and w.id = ?""", survivor.id(), winner.id());
        }
        for (Form other : byPreference) {
            for (String column : CARRIED) {
                jdbc.update("update vocabulary_entries s set " + column + " = o." + column
                        + " from vocabulary_entries o where s.id = ? and o.id = ? and s." + column + " is null",
                        survivor.id(), other.id());
            }
            jdbc.update("""
                    update vocabulary_entries s set meaning = o.meaning, meaning_language = o.meaning_language
                    from vocabulary_entries o where s.id = ? and o.id = ? and s.meaning is null""",
                    survivor.id(), other.id());
            jdbc.update("""
                    update anki_links set entry_id = ? where entry_id = ?
                      and deck_id not in (select deck_id from anki_links where entry_id = ?)""",
                    survivor.id(), other.id(), survivor.id());
            jdbc.update("update review_logs set card_id = ? where card_type = 'WORD' and card_id = ?", survivor.id(),
                    other.id());
            jdbc.update("delete from vocabulary_entries where id = ?", other.id());
        }
        Timestamp updated = forms.stream().map(Form::updated).max(Comparator.naturalOrder()).orElseThrow();
        jdbc.update("update vocabulary_entries set term = ?, display_term = ?, updated_at = ? where id = ?",
                family.key(), Elisions.shown(survivor.display(), family.key()), updated, survivor.id());
    }

    private int rekeyWordCounts() {
        List<Object[]> stale = jdbc.query("select user_id, term, times from word_counts where language = 'FR' "
                + "and term ~ ?", (rs, n) -> new Object[] {rs.getLong(1), rs.getString(2), rs.getLong(3)},
                Elisions.frenchTermPattern());
        for (Object[] row : stale) {
            tx.executeWithoutResult(status -> {
                jdbc.update("delete from word_counts where user_id = ? and language = 'FR' and term = ?", row[0],
                        row[1]);
                jdbc.update("""
                        insert into word_counts (user_id, language, term, times) values (?, 'FR', ?, ?)
                        on conflict (user_id, language, term) do update set times = word_counts.times + excluded.times""",
                        row[0], key((String) row[1]), row[2]);
            });
        }
        return stale.size();
    }
}
