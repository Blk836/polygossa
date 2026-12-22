package app.lector.video;

import app.lector.text.Category;
import app.lector.text.TextDtos.TextSummary;
import app.lector.text.TextService;
import app.lector.token.Language;
import app.lector.user.AuthUser;
import app.lector.user.CurrentUser;
import app.lector.user.User;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/texts")
public class VideoController {

    private final VideoImportService videos;
    private final TextService texts;
    private final CurrentUser currentUser;
    private final ImportProgress progress;

    public VideoController(VideoImportService videos, TextService texts, CurrentUser currentUser,
                           ImportProgress progress) {
        this.videos = videos;
        this.texts = texts;
        this.currentUser = currentUser;
        this.progress = progress;
    }

    @PostMapping(value = "/import-youtube", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public TextSummary importYouTube(@AuthenticationPrincipal AuthUser principal,
                                     @RequestParam("url") String url,
                                     @RequestParam("language") Language language,
                                     @RequestParam(value = "title", required = false) String title,
                                     @RequestParam(value = "isPublic", defaultValue = "false") boolean isPublic,
                                     @RequestParam(value = "transcript", required = false) String transcript,
                                     @RequestPart(value = "file", required = false) MultipartFile file,
                                     @RequestParam(value = "category", required = false) Category category,
                                     @RequestParam(value = "importId", required = false) String importId) {
        User user = currentUser.load(principal);
        return progress.track(principal.id(), importId, listener -> texts.statsSummary(user, videos.importVideo(user,
                new VideoImportService.VideoImport(url, language, title, isPublic, file, transcript, category,
                        listener))));
    }

    @GetMapping("/import-progress/{importId}")
    public ImportProgress.Progress importProgress(@AuthenticationPrincipal AuthUser principal,
                                                  @PathVariable String importId) {
        return progress.of(principal.id(), importId);
    }
}
