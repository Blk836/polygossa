package app.lector.writing;

import app.lector.ai.SpeechClient;
import app.lector.common.ApiException;
import app.lector.storage.FileStore;
import app.lector.storage.StorageService;
import app.lector.user.User;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Service
public class WritingAudioService {

    public static final int MAX_SENTENCES = 40;

    public record SentenceAudio(String text, String url) {}

    public record AudioDto(List<SentenceAudio> sentences) {}

    record Stored(String text, String file) {}

    private final WritingTestRepository tests;
    private final WritingViews views;
    private final SpeechClient speech;
    private final StorageService storage;
    private final ObjectMapper json;

    public WritingAudioService(WritingTestRepository tests, WritingViews views, SpeechClient speech,
                               StorageService storage, ObjectMapper json) {
        this.tests = tests;
        this.views = views;
        this.speech = speech;
        this.storage = storage;
        this.json = json;
    }

    @Transactional
    public AudioDto audio(User user, Long id) {
        WritingTest piece = tests.owned(user, id);
        if (!"finished".equals(WritingViews.status(piece))) {
            throw ApiException.conflict("Only a finished piece can be heard");
        }
        List<Stored> stored = stored(piece);
        if (stored.isEmpty()) {
            stored = make(piece);
            piece.audio(json.writeValueAsString(stored));
        }
        String base = "/api/writing/tests/" + piece.getId() + "/audio/";
        List<SentenceAudio> sentences = new ArrayList<>();
        for (int i = 0; i < stored.size(); i++) {
            sentences.add(new SentenceAudio(stored.get(i).text(), base + i));
        }
        return new AudioDto(sentences);
    }

    @Transactional(readOnly = true)
    public FileStore.Opened file(User user, Long id, int index, String range) {
        List<Stored> stored = stored(tests.owned(user, id));
        if (index < 0 || index >= stored.size()) {
            throw ApiException.notFound("Audio");
        }
        return storage.open(stored.get(index).file(), range, "Audio");
    }

    public void deleteFiles(User user) {
        for (String audio : tests.findAudioByUserId(user.getId())) {
            read(audio).forEach(s -> storage.delete(s.file()));
        }
    }

    private List<Stored> make(WritingTest piece) {
        List<String> sentences = WritingSentences.split(views.grade(piece).correctedText());
        List<Stored> made = new ArrayList<>();
        try {
            for (String sentence : sentences.subList(0, Math.min(MAX_SENTENCES, sentences.size()))) {
                byte[] mp3 = speech.synthesize(piece.getLanguage(), sentence);
                made.add(new Stored(sentence, storage.saveGenerated(mp3, "mp3", "audio/mpeg")));
            }
        } catch (ApiException e) {
            made.forEach(s -> storage.delete(s.file()));
            throw e;
        }
        return made;
    }

    private List<Stored> stored(WritingTest piece) {
        return piece.getAudioJson() == null ? new ArrayList<>() : read(piece.getAudioJson());
    }

    private List<Stored> read(String audio) {
        return json.readValue(audio, new TypeReference<List<Stored>>() {});
    }
}
