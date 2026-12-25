package app.lector.user;

import app.lector.token.Language;
import app.lector.token.NativeLanguage;

public record MeDto(
        Long id,
        String email,
        String displayName,
        Language targetLanguage,
        NativeLanguage nativeLanguage,
        int dailyReviewGoal,
        DailyGoal dailyGoal,
        boolean streakNeedsGoal,
        String timezone,
        String photoUrl,
        boolean admin,
        Tours tours,
        boolean ankiConnected,
        boolean reviewInAnki) {

    static MeDto of(User user, Admins admins) {
        return new MeDto(user.getId(), user.getEmail(), user.getDisplayName(), user.getTargetLanguage(),
                user.getNativeLanguage(), user.getDailyReviewGoal(), user.effectiveDailyGoal(), user.isStreakNeedsGoal(), user.getTimezone(), user.photoUrl(), admins.isAdmin(user), user.getTours(),
                user.isAnkiConnected(), user.isReviewInAnki());
    }
}
