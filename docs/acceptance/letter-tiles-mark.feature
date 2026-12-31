Feature: Letter tiles replace Polly the bee
  The app is for friends and family, not for sale, so it drops the mascot for a quiet, bookish mark:
  four letter tiles spelling the start of the name, the first one in honey. Polly and the honey jar leave
  every screen. Honey stays the colour of a known word, and the honeycomb map stays.
  Supersedes polly-the-bee.feature and polly-more.feature wherever they describe Polly herself.

  # The mark
  Scenario: The top bar shows the letter tiles before the name
    When I open any page with the top bar
    Then four square tiles in a 2 by 2 grid sit just before the brand name
    And they show the first four letters of the brand name in capitals, "P O L Y", left to right, top to bottom
    And the first tile is honey and the other three are the card colour, each with a thin outline
    And screen readers hear only the brand name, not the tiles

  Scenario: The browser tab icon is the letter tiles
    When I open any page
    Then the browser tab icon is the same four tiles

  Scenario: Brand name stays configurable
    Given the brand name is configured as "Lexo"
    Then the tiles in the top bar and the tab icon show "L E X O"

  Scenario: A short brand name
    Given the brand name is configured as "Abc"
    Then the tiles show "A B C" and the fourth tile is left blank

  Scenario: Dark theme
    Given the dark theme
    Then the tiles' outlines and letters stay clearly visible against the page and the honey tile

  # Polly leaves
  Scenario: No bee anywhere
    When I use any screen in the app, in light or dark theme
    Then no bee is drawn anywhere: not in the top bar, the tab icon, empty screens, errors, loading or celebrations

  Scenario: Empty screens are text only
    When any list is empty (library, words, phrases, playlists, classes, forum, Explore, review, progress, writing)
    Then the dashed box shows its message and buttons as today, with no picture above them

  Scenario: Errors are text only
    When a page inside the app fails to load
    Then I see "This page couldn't load", "Check your connection and try again." and "Try again", with no picture
    And an address that isn't a page shows "Page not found" and a link home, with no picture

  Scenario: Looking up a word shows a spinner
    When I click a word and its meaning is still loading in the popup
    Then a small spinner shows where Polly used to be
    And screen readers still hear that it is loading

  Scenario: Grading my writing
    When I hand in a writing test and the grading is under way
    Then "Grading your writing…" sits above the outline of the results, with no picture

  Scenario: Finishing a lesson
    When I finish a lesson
    Then the summary heading reads "Lesson complete" with nothing beside it, and the numbers and buttons are unchanged

  # Winning moments stay, without the bee
  Scenario: Reaching a known-word milestone
    When marking words known takes me past 100, 500, 1,000 or 5,000 known words
    Then the "<milestone> words known" message shows with a "Keep reading" button, but no picture
    And its line reads "Keep reading to reach the next one." instead of the one about a full jar
    And everything else about it (once per milestone and language, close with Escape, doesn't block the page) is unchanged

  Scenario: Keeping a streak
    When I do enough today to start or keep my streak
    Then the streak message shows as today, but no picture, and slides away as today

  # The known-word count
  Scenario: The known count in the top bar is plain
    Then the top bar shows "<count> known" with no jar or other picture before it
    And it still links to the Words list and reads "<count> known words" to screen readers

  Scenario: Marking a word known
    Given I am reading
    When I mark a word known from the popup or with the keyboard
    Then nothing flies across the screen and nothing wobbles
    And the count goes up by one

  Scenario: Reduced motion
    Given my system is set to reduce motion
    Then milestone and streak messages appear without animating in, as today
