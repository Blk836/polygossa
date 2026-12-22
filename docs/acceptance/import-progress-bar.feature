Feature: A progress bar while importing
  The steps are real, reported by the backend as it works. Movement within a step is estimated from the video's length.

  Scenario: A video without captions shows each step
    When I import a YouTube video without captions
    Then a progress bar replaces the "Still working" text
    And it names the current step: "Reading the video", "Downloading the audio", "Transcribing the audio", then
      "Preparing your lesson"
    And the bar only moves forward, and the lesson opens when it finishes

  Scenario: A video with captions skips the audio steps
    Then the bar goes from "Reading the video" to "Preparing your lesson"

  Scenario: Transcribing a long video
    Given transcription is taking longer than estimated
    Then the bar slows down but never reaches the end before the import is done

  Scenario: The downloader is being repaired
    Then the step says "Updating the YouTube downloader"

  Scenario: Other imports (pasted text, web address, subtitles, book)
    When one takes longer than a second
    Then I see a moving bar without a percentage, labelled "Importing"

  Scenario: The import fails
    Then the bar disappears, I see the reason, and I can try again

  Scenario: Progress can't be read
    Given the progress check fails but the import is still running
    Then the bar stays where it is and the import still finishes

  Scenario: Progress is private
    Then nobody else can see the progress of my import

  Scenario: Screen readers and reduced motion
    Then the bar and its current step are announced
    And with reduced motion on, the bar doesn't animate
