package app.lector.writing;

import app.lector.user.AuthUser;
import app.lector.user.CurrentUser;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/writing")
public class WritingTimeController {

    public record SittingDto(long id) {}

    public record HeartbeatRequest(long seconds) {}

    public record TimeDto(long writingSeconds) {}

    private final WritingTimeService time;
    private final CurrentUser currentUser;

    public WritingTimeController(WritingTimeService time, CurrentUser currentUser) {
        this.time = time;
        this.currentUser = currentUser;
    }

    @PostMapping("/tests/{id}/sittings")
    @ResponseStatus(HttpStatus.CREATED)
    public SittingDto start(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id) {
        return new SittingDto(time.start(currentUser.load(principal), id));
    }

    @PostMapping("/sittings/{id}/heartbeat")
    public TimeDto heartbeat(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id,
                             @RequestBody HeartbeatRequest req) {
        return new TimeDto(time.beat(currentUser.load(principal), id, req.seconds()));
    }
}
