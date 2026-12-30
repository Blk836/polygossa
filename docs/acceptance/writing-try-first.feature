Feature: I try to fix a mistake before I'm shown where it is
  The explanation, the highlighted letters and the accent to add were all shown before any attempt, so a fix could be
  typed by following them without remembering any French. This supersedes the highlights and explanation shown on
  opening a mistake in writing-fix-highlights.feature and writing-inline-corrections.feature. A missing letter was
  marked as a thin line between two letters, which gave nothing to edit.

  Scenario: First attempt shows only the kind of mistake
    Given a mistake I haven't checked yet
    When I hover over it or open its box
    Then I see its kind, such as "Spelling", "Accent" or "Agreement"
    And I see no explanation, highlight or accent line

  Scenario: A wrong Check brings the help
    Given I typed a wrong fix
    When I press "Check"
    Then I see "Not quite", the hint, the explanation and the highlight

  Scenario: Pausing while typing gives nothing away
    Given I typed a wrong fix
    When I stop typing
    Then it stays red, no try is counted and no help appears

  Scenario: A right first attempt still teaches me
    Given I typed the right fix on my first go
    When it turns green
    Then its explanation shows under my text
    And the box moves to the next mistake

  Scenario: A missing letter highlights the whole word
    Given I wrote "plusiers" for "plusieurs" and my first check was wrong
    Then all of "plusiers" is highlighted
    And the box says "A letter is missing"

  Scenario: A missing word still marks the gap
    Given "et parlons" should be "et nous parlons" and my first check was wrong
    Then a marker shows between "et" and "parlons"

  Scenario: The answer after three wrong tries
    Given I've checked a mistake wrongly three times
    Then the box shows the correction for me to type

  Scenario: Pieces marked before this change
    Given a mistake that has no kind saved
    Then its box says "Something's wrong here" until my first wrong check
