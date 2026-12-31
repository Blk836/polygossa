Feature: Coming back to the exact word and second I left
  Today a lesson reopens on the page I was on, and its video or audio is cued to that page's first word. A long page
  can hold a minute or more of video, so leaving halfway down it loses my place. Instead the lesson remembers the
  word I was on and, for a video or audio lesson, the second it had reached, and picks up there.

  Background:
    Given I am signed in

  # --- Video and audio lessons -----------------------------------------------------------------------------------

  Scenario: A video lesson reopens at the second I left it
    Given I watched a video lesson up to 4:37, which is partway down page 3
    When I leave the lesson and open it again later
    Then it opens on page 3
    And the word being spoken at 4:37 is lit, as it was when I left
    And the video is ready at 4:37, paused
    When I press play
    Then it carries on from 4:37, not from the top of page 3

  Scenario: An audio lesson reopens at the second I left it
    Given I listened to an audio lesson up to 2:10
    When I open it again
    Then the audio is ready at 2:10 and the page holding the word spoken then is shown

  Scenario: Pausing and leaving keeps the spot, not the last page turn
    Given I played a video lesson from the top of page 2 and paused at 1:52, still on page 2
    When I go to the library and come back
    Then the video is ready at 1:52, not at the top of page 2

  Scenario: Closing the tab while it plays still keeps my spot
    Given a video lesson is playing at 6:05
    When I close the browser tab without pausing
    And I open the lesson again
    Then it is ready within a few seconds of 6:05

  Scenario: My spot follows me to another device
    Given I left a video lesson at 3:20 on my laptop
    When I open the same lesson on my phone
    Then it is ready at 3:20 there too

  Scenario: Going back to an earlier part moves my spot back
    Given I had watched up to 8:00 and then jumped back to 2:00 to hear a part again, and left there
    When I open the lesson again
    Then it is ready at 2:00
    And the words I read up to 8:00 still count as read, and going back takes none away
    And hearing a part again counts its words again, as re-reading a page always has

  Scenario: A lesson I finished starts again from the beginning
    Given I watched a video lesson to its end
    When I open it again
    Then it is ready at 0:00 on page 1

  Scenario: Pause-after-each-sentence resumes at the sentence I was on
    Given "Pause after each sentence" is on and I left while paused after sentence 14
    When I open the lesson again
    Then it is ready at the start of sentence 15, the one that plays next

  Scenario: A video without word timings still resumes at the second
    Given a video lesson whose word timings are estimated rather than given
    And I left it at 5:00
    When I open it again
    Then the video is ready at 5:00
    And the page shown is the one the estimated timings put at 5:00

  # --- Reading without media -------------------------------------------------------------------------------------

  Scenario: A text lesson reopens with the word I last looked up in view
    Given a text lesson with no audio or video
    And the last word I clicked was on page 4
    When I open it again
    Then it opens on page 4

  Scenario: A text lesson I only paged through reopens on that page, as today
    Given I turned to page 6 of a text lesson and clicked no word there
    When I open it again
    Then it opens on page 6

  # --- Things that win over the saved spot -----------------------------------------------------------------------

  Scenario: A link to a page opens that page
    Given my saved spot is at 4:37 on page 3
    When I open the lesson from a link that names page 7
    Then it opens on page 7 and the video is cued to the top of page 7

  Scenario: Clicking a word plays from that word, whatever was saved
    Given my saved spot is at 4:37
    When I open the lesson and click a word's play button on page 3
    Then playback starts from that word

  # --- Failure paths ---------------------------------------------------------------------------------------------

  Scenario: The lesson was shortened since I left
    Given I left a lesson at a word that no longer exists because the lesson was edited to be shorter
    When I open it again
    Then it opens on its last page instead of failing

  Scenario: The video can't load
    Given my saved spot is at 4:37 but YouTube fails to load the video
    When I open the lesson
    Then the text still opens on page 3, the page that held 4:37, and I can read it

  Scenario: Saving my spot fails
    Given the app can't reach the server while I watch
    When I leave the lesson
    Then nothing tells me off or blocks me
    And next time it opens at the last spot that did save
