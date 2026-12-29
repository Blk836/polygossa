package app.lector.writing;

import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Earlier;
import app.lector.ai.WritingGrader.Grade;
import app.lector.ai.WritingGrader.Tip;
import java.util.ArrayList;
import java.util.List;

final class WritingRemark {

    private static final int TELLING_LENGTH = 4;
    private static final String SENTENCE_END = ".!?…";

    private record Span(int from, int to) {

        boolean covers(Span other) {
            return from <= other.from && other.to <= to;
        }
    }

    private WritingRemark() {}

    static Grade settle(Grade grade, String content, Earlier earlier) {
        String text = plain(content);
        List<Span> given = earlier.corrections().stream().map(c -> plain(c.corrected()).replaceAll("[.,;:!?…]+$", ""))
                .filter(WritingRemark::telling).flatMap(w -> spans(text, w).stream()).toList();
        List<Correction> corrections = new ArrayList<>();
        List<Tip> tips = new ArrayList<>(grade.tips());
        for (Correction c : grade.corrections()) {
            List<Span> places = spans(text, plain(c.original()).replaceAll("[.,;:!?…]+$", ""));
            if (!places.isEmpty() && places.stream().allMatch(p -> given.stream().anyMatch(g -> g.covers(p)))) {
                tips.add(new Tip(c.original(), c.corrected(), c.explanation()));
            } else {
                corrections.add(missed(text, places, plain(c.original()), earlier) ? c.asMissed() : c);
            }
        }
        return new Grade(grade.score(), grade.level(), grade.rubric(), corrections, grade.correctedText(),
                grade.summary(), tips, grade.levelReason());
    }

    private static boolean telling(String wording) {
        return wording.length() >= TELLING_LENGTH;
    }

    private static boolean missed(String text, List<Span> places, String original, Earlier earlier) {
        String before = plain(earlier.text());
        boolean unchanged = !places.isEmpty()
                && places.stream().allMatch(p -> !spans(before, withNeighbours(text, p)).isEmpty());
        return unchanged && earlier.corrections().stream().map(c -> plain(c.original()))
                .noneMatch(o -> text.contains(o) && (o.contains(original) || original.contains(o)));
    }

    private static String withNeighbours(String text, Span span) {
        String before = text.substring(0, span.from()).stripTrailing();
        String after = text.substring(span.to());
        int from = before.isEmpty() || SENTENCE_END.indexOf(before.charAt(before.length() - 1)) >= 0 ? span.from()
                : before.lastIndexOf(' ') + 1;
        int next = after.isEmpty() || SENTENCE_END.indexOf(after.charAt(0)) >= 0 ? -1 : after.indexOf(' ');
        int end = next < 0 ? -1 : after.indexOf(' ', next + 1);
        int to = next < 0 ? span.to() : end < 0 ? text.length() : span.to() + end;
        return text.substring(from, to).replaceAll("[.,;:!?…]+$", "");
    }

    private static List<Span> spans(String text, String part) {
        List<Span> out = new ArrayList<>();
        for (int at = part.isEmpty() ? -1 : text.indexOf(part); at >= 0; at = text.indexOf(part, at + 1)) {
            int end = at + part.length();
            boolean starts = at == 0 || !Character.isLetterOrDigit(text.charAt(at - 1));
            boolean ends = end == text.length() || !Character.isLetterOrDigit(text.charAt(end));
            if (starts && ends) {
                out.add(new Span(at, end));
            }
        }
        return out;
    }

    private static String plain(String s) {
        return s.strip().replace('’', '\'').replaceAll("\\s+", " ");
    }
}
