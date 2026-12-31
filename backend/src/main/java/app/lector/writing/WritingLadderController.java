package app.lector.writing;

import app.lector.token.Language;
import app.lector.user.AuthUser;
import app.lector.user.CurrentUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/writing")
public class WritingLadderController {

    private final WritingTestService service;
    private final CurrentUser currentUser;

    public WritingLadderController(WritingTestService service, CurrentUser currentUser) {
        this.service = service;
        this.currentUser = currentUser;
    }

    @GetMapping("/topics")
    public WritingTopicMap.MapView topics(@AuthenticationPrincipal AuthUser principal, @RequestParam Language language) {
        return service.topicMap(currentUser.load(principal), language);
    }

    @GetMapping("/history")
    public WritingHistory history(@AuthenticationPrincipal AuthUser principal, @RequestParam Language language) {
        return service.everyPiece(currentUser.load(principal), language);
    }

    @GetMapping("/ladder")
    public WritingLadder.View ladder(@AuthenticationPrincipal AuthUser principal, @RequestParam Language language) {
        return service.ladder(currentUser.load(principal), language);
    }
}
