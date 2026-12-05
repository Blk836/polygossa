package app.lector.writing;

import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Grade;
import java.util.ArrayList;
import java.util.List;

public final class WritingPass {

    public static final int PASS_POINTS = 15;
    public static final int PART_MINIMUM = 3;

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

    private static boolean below(String level, String topicLevel) {
        if (level == null || topicLevel == null) {
            return false;
        }
        int shown = PromptBank.LEVELS.indexOf(level);
        return shown >= 0 && shown < PromptBank.LEVELS.indexOf(topicLevel);
    }
}
