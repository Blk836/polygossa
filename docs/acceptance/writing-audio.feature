Feature: Hear my corrected writing in my Anki voice, to shadow it aloud
  The owner reads well but speaks little; hearing their own corrected text in the voice they use in Anki
  (Azure's fr-FR-DeniseNeural, via HyperTTS) lets them mimic it and voice the writing out loud.

  Scenario: A finished piece can be heard in the Denise voice
    Given the app has an Azure Speech key
    When I open a finished piece
    Then my corrected text is read by Azure's fr-FR-DeniseNeural voice, sentence by sentence
    And the audio is made once and kept with the piece

  Scenario: The player
    Then the player has Play/Pause and 0.75× / 1× speed
    And the sentence being read is highlighted in the corrected text

  Scenario: Sentence by sentence, for shadowing
    When I turn on "Sentence by sentence"
    Then it plays one sentence, highlights it, and waits for me to press "Next" (or Space)
    So I can repeat each sentence out loud

  Scenario: Past pieces keep their audio
    When I open a finished piece from history again
    Then its audio plays without being made again

  Scenario: Audio fails or there is no Azure key
    When the audio can't be made
    Then the corrected text still shows, with "Audio isn't available right now" and a "Try again" button
    And nothing half-made is kept

  Scenario: Only finished pieces have audio
    Given a piece still waiting for corrections, a draft or an ungraded piece
    Then there is no audio to fetch, so the corrected text can't be heard before it's earned

  Scenario: Deleting my account deletes the audio files too
