Feature: The YouTube downloader repairs itself
  YouTube often changes its player, and an outdated yt-dlp then finds no audio: "Requested format is not available".

  Scenario: An outdated downloader is updated and the import succeeds
    Given yt-dlp fails with "Requested format is not available"
    And a newer yt-dlp is available that works
    When I import a video without captions
    Then yt-dlp is updated, the download is retried, and the video is imported
    And I see no error

  Scenario: Updating doesn't help, but downloading without the sign-in does
    Given the download still fails after the update attempt
    When the app retries without the browser sign-in
    Then the video is imported

  Scenario: Nothing works
    Given every retry fails
    When I import a video without captions
    Then I'm told YouTube's audio can't be downloaded right now, that updating the downloader didn't help, and to upload
      subtitles or paste a transcript
    And nothing is sent to OpenAI and no text is created

  Scenario: The update itself fails, for example with no internet
    When yt-dlp can't be updated
    Then the app still tries without the sign-in before giving up

  Scenario: Looking up a video's length fails the same way
    Given yt-dlp's length lookup fails with "Requested format is not available"
    Then it gets the same update and retries

  Scenario: Other failures don't trigger an update
    Given yt-dlp fails with "Video unavailable"
    Then there is no update or retry, and I see that reason

  Scenario: Several imports fail at once
    Then yt-dlp is updated only once, and at most once every 6 hours

  Scenario: Automatic updates are switched off
    Given the setting for automatic updates is off
    When the download fails with "Requested format is not available"
    Then yt-dlp is not updated, and the app only retries without the sign-in
    And if that fails too, the message suggests updating yt-dlp

  Scenario: The bulk import tool repairs itself the same way
    Given the bulk import tool's download or length lookup fails with "Requested format is not available"
    Then yt-dlp is updated and retried, then tried without the sign-in, before the video is reported as failed
