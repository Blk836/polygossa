package app.lector.video;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import org.springframework.stereotype.Component;

@Component
public class ImportProgress {

    public record Progress(ImportStep step, Integer videoSeconds) {}

    private record Key(Long userId, String importId) {}

    private static final Progress NONE = new Progress(null, null);

    private final Map<Key, Progress> running = new ConcurrentHashMap<>();

    public <T> T track(Long userId, String importId, Function<ImportListener, T> work) {
        if (importId == null) {
            return work.apply(ImportListener.NONE);
        }
        Key key = new Key(userId, importId);
        try {
            return work.apply((step, videoSeconds) -> running.put(key, new Progress(step, videoSeconds)));
        } finally {
            running.remove(key);
        }
    }

    public Progress of(Long userId, String importId) {
        return running.getOrDefault(new Key(userId, importId), NONE);
    }
}
