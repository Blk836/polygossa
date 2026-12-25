package app.lector.user;

import app.lector.common.ApiException;
import app.lector.token.Language;
import app.lector.token.NativeLanguage;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class AccountController {

    public record UpdateMeRequest(
            @Size(min = 1, max = 80) String displayName,
            Language targetLanguage,
            NativeLanguage nativeLanguage,
            @Min(1) @Max(500) Integer dailyReviewGoal,
            DailyGoal dailyGoal,
            Boolean streakNeedsGoal,
            String timezone,
            Boolean tours,
            Boolean reviewInAnki) {}

    public record LanguageDto(String code, String name, String speechLocale, boolean spaceDelimited) {}

    public record NativeLanguageDto(String code, String name, String nativeName) {}

    private final CurrentUser currentUser;
    private final Admins admins;

    public AccountController(CurrentUser currentUser, Admins admins) {
        this.currentUser = currentUser;
        this.admins = admins;
    }

    @GetMapping("/me")
    @Transactional(readOnly = true)
    public MeDto me(@AuthenticationPrincipal AuthUser principal) {
        return MeDto.of(currentUser.load(principal), admins);
    }

    @PatchMapping("/me")
    @Transactional
    public MeDto update(@AuthenticationPrincipal AuthUser principal, @Valid @RequestBody UpdateMeRequest req) {
        User user = currentUser.load(principal);
        applyName(user, req.displayName());
        if (req.targetLanguage() != null) {
            user.setTargetLanguage(req.targetLanguage());
        }
        if (req.nativeLanguage() != null) {
            user.setNativeLanguage(req.nativeLanguage());
        }
        if (req.dailyReviewGoal() != null) {
            user.setDailyReviewGoal(req.dailyReviewGoal());
        }
        if (req.dailyGoal() != null) {
            user.setDailyGoal(req.dailyGoal());
        }
        if (req.streakNeedsGoal() != null) {
            user.setStreakNeedsGoal(req.streakNeedsGoal());
        }
        if (req.timezone() != null) {
            try {
                user.setTimezone(ZoneId.of(req.timezone()).getId());
            } catch (Exception e) {
                throw ApiException.badRequest("Unknown time zone: " + req.timezone());
            }
        }
        applyDisplayChoices(user, req);
        return MeDto.of(user, admins);
    }

    private static void applyName(User user, String name) {
        if (name == null) {
            return;
        }
        if (name.isBlank()) {
            throw ApiException.badRequest("Your name can't be blank.");
        }
        user.setDisplayName(name.trim());
    }

    private static void applyDisplayChoices(User user, UpdateMeRequest req) {
        if (req.tours() != null) {
            user.setToursOn(req.tours());
        }
        if (req.reviewInAnki() != null) {
            user.setReviewInAnki(req.reviewInAnki());
        }
    }

    @PostMapping("/me/tours/{name}/seen")
    @Transactional
    public MeDto tourSeen(@AuthenticationPrincipal AuthUser principal, @PathVariable String name) {
        User user = currentUser.load(principal);
        if (!Tours.validName(name)) {
            throw ApiException.badRequest("Tour names are lower-case letters and dashes, 30 at most");
        }
        if (!user.markTourSeen(name)) {
            throw ApiException.badRequest("Too many tours");
        }
        return MeDto.of(user, admins);
    }

    @GetMapping("/languages")
    public List<LanguageDto> languages() {
        return Arrays.stream(Language.values())
                .map(l -> new LanguageDto(l.code(), l.displayName(), l.speechLocale(), l.spaceDelimited()))
                .toList();
    }

    @GetMapping("/languages/native")
    public List<NativeLanguageDto> nativeLanguages() {
        return Arrays.stream(NativeLanguage.values())
                .map(l -> new NativeLanguageDto(l.code(), l.displayName(), l.nativeName()))
                .toList();
    }
}
