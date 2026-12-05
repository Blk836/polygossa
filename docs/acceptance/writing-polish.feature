Feature: Writing feedback that never looks dead, and a start page that's pleasant to look at
  Clicking Check after the answer was shown did nothing visible when the copy had a typo (the owner typed
  "aux Étas-Unis" for "aux États-Unis"). The start page stretched free writing into a big empty box beside the topic
  card, and "See all topics" was unreadable dark-on-dark and tucked under the skill list.

  Scenario: After the answer is shown, a wrong copy says where it differs
    Given the correction "aux États-Unis" is shown after three tries
    When I type "aux Étas-Unis" and click Check
    Then I see "Not quite. “Étas-Unis” should be “États-Unis”." under the box
    And the piece stays at "Corrections to do: 1"

  Scenario: A missing or extra word is named too
    Given the correction "je suis allée" is shown
    When I type "je suis"
    Then the message says "“allée” is missing."
    When I type "je suis bien allée"
    Then the message says "“bien” shouldn't be there."

  Scenario: Check never looks like it did nothing
    When I click Check and a rewrite is still wrong, for any reason
    Then that mistake shows a "Not quite" message saying why

  Scenario: Today's topic is the main card, full width
    When I open Writing
    Then "Today's topic" spans the page with my level, a progress bar of skills done, and each skill as a chip with
      its passes as dots
    And "Get today's topic" and "See all topics" sit side by side as buttons

  Scenario: Free writing is a slim row
    Then free writing is one row under the topic card, with a one-line description and its button
    And it is never stretched to the topic card's height

  Scenario: "See all topics" is readable
    Then its text contrasts with its background at least 4.5 to 1, in dark and light themes

  Scenario: Skills to revisit show as chips on the topic card
    Given I have a skill to revisit
    Then it shows as a chip with its level under "To revisit"

  Scenario: All topics shows passes as the same dots
    When I open All topics
    Then each skill heading shows its passes as dots, like the start page
