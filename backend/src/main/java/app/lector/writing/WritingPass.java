package app.lector.writing;

import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Grade;
import app.lector.ai.WritingGrader.RubricScore;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

public final class WritingPass {

    public static final int PASS_POINTS = 15;
    public static final int PART_MINIMUM = 3;
    private static final int TIED_PARTS = 2;

    public record Result(boolean passed, List<String> reasons) {}

    private WritingPass() {}

    public static Result judge(String topicLevel, Grade grade) {
        if (grade == null) {
            return new Result(false, List.of());
        }
        List<String> reasons = new ArrayList<>();
        if (WritingGrader.points(grade) < PASS_POINTS) {
            reasons.add("a pass needs " + PASS_POINTS + " / " + WritingGrader.outOf(grade));
        }
        grade.rubric().stream().filter(r -> r.score() < PART_MINIMUM)
                .forEach(r -> reasons.add(r.criterion() + " needs at least " + PART_MINIMUM + " / 5"));
        if (below(grade.level(), topicLevel)) {
            reasons.add("this is " + (topicLevel.startsWith("A") ? "an " : "a ") + topicLevel + " topic and your writing reads at about " + grade.level());
        }
        return new Result(reasons.isEmpty(), List.copyOf(reasons));
    }

    public static List<String> toStrengthen(Grade grade) {
        List<String> failed = parts(grade.rubric().stream().filter(r -> r.score() < PART_MINIMUM));
        if (!failed.isEmpty()) {
            return failed;
        }
        int lowest = grade.rubric().stream().mapToInt(RubricScore::score).min().orElse(0);
        return parts(grade.rubric().stream().filter(r -> r.score() == lowest).limit(TIED_PARTS));
    }

    private static List<String> parts(Stream<RubricScore> scores) {
        return scores.map(RubricScore::criterion).toList();
    }

    private static boolean below(String level, String topicLevel) {
        if (level == null || topicLevel == null) {
            return false;
        }
        int shown = PromptBank.LEVELS.indexOf(level);
        return shown >= 0 && shown < PromptBank.LEVELS.indexOf(topicLevel);
    }
}
