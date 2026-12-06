Feature: Review in Anki instead of the app's flashcards
  A learner who reviews their words in Anki can turn off the app's own flashcard Review. The Anki sync on Words keeps
  working as before; only the in-app flashcards, and everything that sends you to them, go away.

  Background:
    Given I am signed in on the Pro plan

  Scenario: The switch is off to begin with
    When I open Settings › Anki
    Then I see a switch "I review my words in Anki" that is off
    And the Practice menu shows Review, Words and Write

  Scenario: The switch is there before Anki is connected
    Given I have not connected Anki
    When I open Settings › Anki
    Then I see the switch "I review my words in Anki"

  Scenario: Turning it on hides the flashcards everywhere
    When I turn on "I review my words in Anki"
    Then the Practice menu shows only Words and Write
    And clicking Practice in the top bar opens Words
    And the top bar shows no count of cards due
    And the Review tour is not offered
    And Settings no longer offers reviews as the daily goal

  Scenario: A reviews daily goal gives way to reading
    Given my daily goal is 20 reviews a day
    When I turn on "I review my words in Anki"
    Then my daily goal counts words read instead, as it does on the Free plan
    And when I turn it off again my goal is 20 reviews a day

  Scenario: The choice is kept
    Given I turned on "I review my words in Anki"
    When I reload the page, or sign in again on another device
    Then the switch is still on and Review is still hidden

  Scenario: Finishing a lesson points to Words, not Review
    Given "I review my words in Anki" is on
    When I finish a lesson
    Then the summary offers "See your words" and no "Review your words"

  Scenario: Opening the Review address directly
    Given "I review my words in Anki" is on
    When I go to /review
    Then I see no flashcards and no daily goal
    And I see that I review my words in Anki, with a link to the setting to turn the flashcards back on

  Scenario: Turning it off brings everything back as it was
    Given "I review my words in Anki" was on
    And I had words due for review
    When I turn it off
    Then Review is back in the Practice menu, the due count is back in the top bar
    And the same words are due, with their review history unchanged

  Scenario: Nothing about my words changes while it's on
    Given "I review my words in Anki" is on
    When days pass
    Then no word changes status or schedule because of the app's flashcards
    And the Anki sync still updates my words from Anki as before

  Scenario: Saving the switch fails
    Given the server can't be reached
    When I turn on "I review my words in Anki"
    Then I'm told it couldn't be saved
    And the switch goes back to off and Review stays in the menu

  Scenario: Free plan
    Given I am on the Free plan
    When I open Settings › Anki
    Then I see the switch too, and turning it on hides Review (and its upgrade note) from the Practice menu
