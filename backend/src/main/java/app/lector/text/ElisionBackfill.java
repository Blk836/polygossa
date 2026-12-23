package app.lector.text;

import app.lector.progress.ReadingProgress;
import app.lector.progress.ReadingProgressRepository;
import app.lector.token.ElisionJoiner;
import app.lector.token.Elisions;
import app.lector.token.Language;
import app.lector.token.Token;
import app.lector.token.TokenizationService;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Component
public class ElisionBackfill implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ElisionBackfill.class);

    private final TextRepository repository;
    private final ReadingProgressRepository progress;
    private final TextService texts;
    private final ObjectMapper json;
    private final TransactionTemplate tx;

    public ElisionBackfill(TextRepository repository, ReadingProgressRepository progress, TextService texts,
                           ObjectMapper json, PlatformTransactionManager transactions) {
        this.repository = repository;
        this.progress = progress;
        this.texts = texts;
        this.json = json;
        this.tx = new TransactionTemplate(transactions);
    }

    @Override
    public void run(ApplicationArguments args) {
        int fixed = 0;
        Set<Long> ids = new LinkedHashSet<>(repository.findIdsWithSplitElisions(List.of(Language.FR, Language.IT)));
        ids.addAll(repository.findFrenchIdsWithTokensMatching(Elisions.frenchTokenPattern()));
        for (Long id : ids) {
            try {
                if (Boolean.TRUE.equals(tx.execute(status -> fix(id)))) {
                    fixed++;
                }
            } catch (RuntimeException e) {
                log.warn("Could not join the split elisions of text {}: {}", id, e.getMessage());
            }
        }
        if (fixed > 0) {
            log.info("Joined split elisions in the words of {} text(s)", fixed);
        }
    }

    private boolean fix(Long id) {
        Text text = repository.findById(id).orElse(null);
        if (text == null) {
            return false;
        }
        ElisionJoiner.Joined joined = ElisionJoiner.join(text.getLanguage(), texts.tokens(text));
        List<Token> tokens = rekeyed(text.getLanguage(), joined.tokens());
        if (!joined.changed() && tokens.equals(joined.tokens())) {
            return false;
        }
        DifficultyEstimator.Estimate estimate = DifficultyEstimator.estimate(text.getLanguage(), tokens);
        text.setTokensJson(json.writeValueAsString(tokens));
        text.setWordsJson(KnownWords.wordsJson(tokens, json));
        text.setCefrLevel(estimate.level());
        text.setWordCount(estimate.wordCount());
        text.setUniqueWordCount(estimate.uniqueWordCount());
        if (text.getTimingsJson() != null) {
            text.setTimingsJson(json.writeValueAsString(timings(text, joined.newIndex())));
        }
        for (ReadingProgress p : progress.findForText(text.getId())) {
            p.setPosition(position(p.getPosition(), joined));
        }
        return true;
    }

    private static List<Token> rekeyed(Language language, List<Token> tokens) {
        List<Token> out = new ArrayList<>(tokens.size());
        for (Token t : tokens) {
            boolean stale = t.word() && t.lemma() == null && t.normalized() != null
                    && !t.normalized().equals(TokenizationService.normalize(t.text(), language));
            out.add(stale ? new Token(t.index(), t.text(), true, TokenizationService.normalize(t.text(), language),
                    null, t.reading(), t.sentence()) : t);
        }
        return out;
    }

    private List<AudioAligner.WordTiming> timings(Text text, int[] newIndex) {
        List<AudioAligner.WordTiming> old = json.readValue(text.getTimingsJson(),
                new TypeReference<List<AudioAligner.WordTiming>>() {});
        List<AudioAligner.WordTiming> out = new ArrayList<>(old.size());
        for (AudioAligner.WordTiming t : old) {
            int i = t.i() >= 0 && t.i() < newIndex.length ? newIndex[t.i()] : t.i();
            AudioAligner.WordTiming last = out.isEmpty() ? null : out.getLast();
            if (last != null && last.i() == i) {
                out.set(out.size() - 1, new AudioAligner.WordTiming(i, Math.min(last.s(), t.s()),
                        Math.max(last.e(), t.e())));
            } else {
                out.add(new AudioAligner.WordTiming(i, t.s(), t.e()));
            }
        }
        return out;
    }

    private static int position(int old, ElisionJoiner.Joined joined) {
        int[] newIndex = joined.newIndex();
        if (old < 0) {
            return old;
        }
        return old < newIndex.length ? newIndex[old] : old - (newIndex.length - joined.tokens().size());
    }
}
