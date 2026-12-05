package app.lector.writing;

import app.lector.storage.FileStore;
import app.lector.user.AuthUser;
import app.lector.user.CurrentUser;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/writing/tests/{id}/audio")
public class WritingAudioController {

    private final WritingAudioService audio;
    private final CurrentUser currentUser;

    public WritingAudioController(WritingAudioService audio, CurrentUser currentUser) {
        this.audio = audio;
        this.currentUser = currentUser;
    }

    @GetMapping
    public WritingAudioService.AudioDto sentences(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id) {
        return audio.audio(currentUser.load(principal), id);
    }

    @GetMapping("/{index}")
    public ResponseEntity<Resource> file(@AuthenticationPrincipal AuthUser principal, @PathVariable Long id,
                                         @PathVariable int index,
                                         @RequestHeader(value = HttpHeaders.RANGE, required = false) String range) {
        FileStore.Opened file = audio.file(currentUser.load(principal), id, index, range);
        return file.response().contentType(MediaType.parseMediaType("audio/mpeg")).body(file.body());
    }
}
