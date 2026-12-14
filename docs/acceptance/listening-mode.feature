Feature: Listening mode: hear each sentence before seeing it
  A third reader view beside Pages and Sentences, for testing listening comprehension. It moves sentence by sentence
  like the sentence view, but the sentence being played is blurred until I reveal it, and playback stops at the end
  of every sentence so I can replay it or reveal it. Once revealed, the sentence is the normal reader: word colours,
  the word card and saving all work. Only sentences I revealed count towards my known words.

  Background:
    Given I am signed in and open a lesson with word-timed audio or a video in the reader

  # --- Choosing it -----------------------------------------------------------------------------------------------

  Scenario: Listen is a third choice of view
    When I open the reader settings ("Aa")
    Then "View" offers Pages, Sentences and Listen
    When I pick Listen
    Then the lesson shows one sentence at a time, the one in focus blurred
    And the choice is remembered for every lesson, and the next lesson's first paint already uses it

  Scenario: Switching to Listen keeps my place
    Given I am on page 3 in the page view
    When I switch to Listen
    Then the sentence in focus is the first sentence that starts on page 3, blurred

  Scenario: A lesson with no audio or video can't be listened to
    Given a lesson with no audio and no video
    When I open the reader settings
    Then Listen is shown but disabled, with the note "This lesson has no audio to listen to"

  Scenario: A lesson whose audio isn't matched to its words can't be listened to
    Given a lesson whose audio has no word timings, so its sentences can't be found in it
    Then Listen is disabled, with the note "This lesson's audio isn't matched to its text yet"

  Scenario: Listen remembered, then a lesson without audio opens in the sentence view
    Given I chose Listen in an earlier lesson
    When I open a lesson with no audio and no video
    Then it opens in the sentence view with its text readable
    And the next lesson with audio opens in Listen again

  # --- Hidden until revealed -------------------------------------------------------------------------------------

  Scenario: The sentence in focus and the ones after it are blurred
    Given I am on sentence 5 and haven't revealed it
    Then sentence 5 is blurred too strongly to read, in its usual place and size
    And sentence 6, faded below it, is blurred too
    And sentence 4, faded above it, is readable if I revealed it, and blurred if I didn't

  Scenario: A blurred sentence gives nothing away
    Given sentence 5 is blurred
    Then its words can't be clicked, selected or copied, and a screen reader doesn't read them
    And the spoken word is not lit inside it
    And the translation area under it is not offered
    And no captions show anywhere, including on the video itself

  Scenario Outline: Revealing the sentence in focus
    Given sentence 5 is blurred
    When I <action>
    Then sentence 5 becomes readable, with its word colours
    And its words can be clicked, as in the sentence view

    Examples:
      | action                     |
      | click "Reveal"             |
      | press Enter                |
      | tap the blurred sentence   |

  Scenario: Revealing while the sentence plays doesn't stop it
    Given sentence 5 is playing
    When I reveal it
    Then the text appears and the audio carries on to the end of the sentence

  Scenario: Revealing doesn't reveal the next sentence
    When I reveal sentence 5 and move on to sentence 6
    Then sentence 6 is blurred

  Scenario: Going back to a revealed sentence shows it readable
    Given I revealed sentence 5 and moved on to sentence 6
    When I go back to sentence 5
    Then it is readable without revealing it again

  Scenario: Reveals last for one visit
    Given I revealed sentences 1 to 12 and left the lesson on sentence 12
    When I open the lesson again
    Then it opens on sentence 12, blurred

  Scenario: With reduced motion, revealing doesn't animate
    Given my system asks for reduced motion
    When I reveal a sentence
    Then it appears without a fade

  # --- Playing and pausing ---------------------------------------------------------------------------------------

  Scenario: Playback stops at the end of every sentence
    Given sentence 5 is playing
    When the audio reaches the end of sentence 5
    Then playback pauses there and sentence 5 stays in focus
    And "Did you catch it?" is shown with "Replay" and "Reveal"
    And this happens whether or not "Pause after each sentence" is on

  Scenario: Replaying the sentence
    Given playback has paused at the end of sentence 5
    When I press R or click "Replay"
    Then sentence 5 plays again from its start, and pauses at its end again
    And it stays as it was: blurred if I hadn't revealed it, readable if I had

  Scenario: Carrying on to the next sentence
    Given playback has paused at the end of sentence 5
    When I press Space, the right arrow or "Next sentence"
    Then sentence 6 slides into focus, blurred, and plays from its start

  Scenario: Moving back plays the earlier sentence
    Given I am on sentence 5
    When I press the left arrow
    Then sentence 4 is in focus and plays from its start

  Scenario: The speed choice applies
    Given I set the speed to 0.75×
    Then each sentence plays at 0.75× and still pauses at its end

  Scenario: A video lesson in Listen
    Given a video lesson in Listen
    Then the video plays sentence by sentence and pauses at each end, as audio does
    And the video layout setting still decides where the video sits

  # --- Known words: only what I revealed -------------------------------------------------------------------------

  Scenario: Moving on from a revealed sentence marks its blue words known
    Given "Turning the page marks new words known" is on
    And I revealed sentence 5, which has three blue words and one yellow word
    When I move to sentence 6
    Then the three blue words become known and my known-word count goes up by three
    And the yellow word stays yellow

  Scenario: Moving on from a sentence I never revealed marks nothing
    Given "Turning the page marks new words known" is on
    And I did not reveal sentence 5, which has blue words
    When I move to sentence 6
    Then no request is made to mark words known, and those words stay blue

  Scenario: With the setting off, moving on marks nothing
    Given "Turning the page marks new words known" is off
    And I revealed sentence 5, which has blue words
    When I move to sentence 6
    Then they stay blue

  Scenario: Finishing the lesson in Listen works as in the other views
    Given I am on the last sentence
    Then the same finish prompt appears as in the other views, saying how many words I didn't click will be
      marked known
    When I click "Finish lesson"
    Then those words are marked known, revealed or not, because I chose to finish

  # --- Leaving Listen --------------------------------------------------------------------------------------------

  Scenario: Switching to another view shows everything
    Given I am on sentence 5 in Listen, not revealed
    When I switch to Sentences
    Then sentence 5 is in focus and readable, and playback no longer pauses after each sentence unless
      "Pause after each sentence" is on
