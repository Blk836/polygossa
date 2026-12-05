package app.lector.writing;

import app.lector.text.DifficultyEstimator;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class WritingLadder {

    public static final int PASS_POINTS = 14;
    public static final int PASSES_TO_MOVE_UP = 3;

    public record Piece(String level, String promptId, Integer points) {}

    public record Position(String level, int passed, int needed) {}

    private WritingLadder() {}

    public static Position position(List<Piece> oldestFirst) {
        List<String> levels = DifficultyEstimator.LEVELS;
        int index = 0;
        int passed = 0;
        for (Piece piece : oldestFirst) {
            if (!levels.get(index).equals(piece.level()) || piece.points() == null || piece.points() < PASS_POINTS) {
                continue;
            }
            passed = Math.min(passed + 1, PASSES_TO_MOVE_UP);
            if (passed == PASSES_TO_MOVE_UP && index < levels.size() - 1) {
                index++;
                passed = 0;
            }
        }
        return new Position(levels.get(index), passed, PASSES_TO_MOVE_UP);
    }

    public static PromptBank.Prompt next(PromptBank bank, List<Piece> oldestFirst) {
        List<PromptBank.Prompt> topics = bank.forLevel(position(oldestFirst).level());
        Map<String, Integer> lastDone = new HashMap<>();
        for (int i = 0; i < oldestFirst.size(); i++) {
            lastDone.put(oldestFirst.get(i).promptId(), i);
        }
        return topics.stream().filter(p -> !lastDone.containsKey(p.id())).findFirst()
                .orElseGet(() -> topics.stream().min(Comparator.comparing(p -> lastDone.get(p.id()))).orElseThrow());
    }
}
