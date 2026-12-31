package app.lector.writing;

import app.lector.token.Language;
import app.lector.user.AuthUser;
import app.lector.user.CurrentUser;
import app.lector.common.ApiException;
import app.lector.user.User;
import app.lector.writing.WritingViews.PieceDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/writing/tests")
public class WritingTestController {

    public record StartRequest(@NotNull Language language, @NotBlank String kind, @Size(max = 16) String promptId) {}

    public record SubmitRequest(@Size(max = 8000) String content) {}

    public record FixRequest(@NotNull @Size(max = 50) List<WritingFixService.Attempt> rewrites, boolean quiet) {}

    public record RetryRequest(int index, @Size(max = 8000) String text) {}

    public record SuggestRequest(@Size(max = 16) String part, boolean all) {}

    private final WritingTestService service;
    private final WritingImproveService improve;
    private final WritingFixService fixes;
    private final CurrentUser currentUser;

    public WritingTestController(WritingTestService service, WritingFixService fixes, WritingImproveService improve,
                                 CurrentUser currentUser) {
        this.service = service;
        this.fixes = fixes;
        this.improve = improve;
        this.currentUser = currentUser;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PieceDto start(@AuthenticationPrincipal AuthUser principal, @Valid @RequestBody StartRequest req) {
        WritingKind kind = switch (req.kind()) {
            case "free" -> WritingKind.FREE;
            case "topic" -> WritingKind.TOPIC;
            default -> throw ApiException.badRequest("kind must be free or topic");
        };
        if (req.promptId() != null) {
            if (kind != WritingKind.TOPIC) {
                throw ApiException.badRequest("Only topics can be picked");
            }
            return service.pick(currentUser.load(principal), req.language(), req.promptId());
        }
        return service.start(currentUser.load(principal), req.language(), kind);
    }

    @PutMapping("/{id}/draft")
    public PieceDto draft(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id,
                          @Valid @RequestBody SubmitRequest req) {
        return service.draft(currentUser.load(principal), id, req.content());
    }

    @PostMapping("/{id}/fixes")
    public PieceDto fix(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id,
                        @Valid @RequestBody FixRequest req) {
        return fixes.fix(currentUser.load(principal), id, req.rewrites(), req.quiet());
    }

    @PostMapping("/{id}/fixes/{index}/answer")
    public PieceDto answer(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id, @PathVariable int index) {
        return fixes.answer(currentUser.load(principal), id, index);
    }

    @PostMapping("/{id}/retries")
    public PieceDto retry(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id,
                          @Valid @RequestBody RetryRequest req) {
        return fixes.retry(currentUser.load(principal), id, req.index(), req.text());
    }

    @PostMapping("/{id}/retries/skip")
    public PieceDto skipRetries(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id) {
        return fixes.skipRetries(currentUser.load(principal), id);
    }

    @PostMapping("/{id}/suggestions")
    public PieceDto suggestions(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id,
                                @Valid @RequestBody SuggestRequest req) {
        User user = currentUser.load(principal);
        return req.all() ? improve.suggestAll(user, id) : improve.suggest(user, id, req.part());
    }

    @PutMapping("/{id}/revision/draft")
    public PieceDto revisionDraft(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id,
                                  @Valid @RequestBody SubmitRequest req) {
        return improve.draft(currentUser.load(principal), id, req.content());
    }

    @PostMapping("/{id}/revision")
    public PieceDto revise(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id,
                           @Valid @RequestBody SubmitRequest req) {
        return improve.revise(currentUser.load(principal), id, req.content());
    }

    @PostMapping("/{id}/revision/grade")
    public PieceDto markRevision(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id) {
        return improve.markLater(currentUser.load(principal), id);
    }

    @GetMapping
    public List<PieceDto> history(@AuthenticationPrincipal AuthUser principal, @RequestParam Language language) {
        return service.history(currentUser.load(principal), language);
    }

    @GetMapping("/{id}")
    public PieceDto get(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id) {
        return service.get(currentUser.load(principal), id);
    }

    @PostMapping("/{id}/submit")
    public PieceDto submit(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id,
                          @Valid @RequestBody SubmitRequest req) {
        return service.submit(currentUser.load(principal), id, req.content());
    }

    @PostMapping("/{id}/grade")
    public PieceDto grade(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id) {
        return service.grade(currentUser.load(principal), id);
    }
}
