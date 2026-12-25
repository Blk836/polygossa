Feature: Suggestions are there as soon as a piece is marked
  The owner looked for suggestions on the corrections screen and found none: they only appeared once every mistake was
  fixed, and nothing said so. This supersedes that order in writing-improve.feature; revising still comes after.

  Scenario: Every part below 5 can be opened while corrections are pending
    Given my piece scored task 5, grammar 2, vocabulary 4, coherence 4 and has mistakes to fix
    Then grammar, vocabulary and coherence each have "Improve this" on the corrections screen
    When I open vocabulary
    Then I see its suggestions, with no button to revise yet

  Scenario: The screen says what comes next after a miss
    Given my topic piece did not pass because grammar scored 2
    Then grammar is marked "You'll revise this next"
    And the corrections say "Next: strengthen grammar"

  Scenario: The screen says what comes next after a pass
    Given my piece passed, or is free writing, with a part below 5
    Then the corrections say "Fix these first, then you can revise to improve any part below 5"

  Scenario: Suggestions don't give away the corrections
    Given I still have mistakes to fix
    When I open a part
    Then the teacher works from the text as I wrote it and is told not to reveal a correction
    And a suggestion that contains a correct answer I haven't found yet is left out
    And no suggestion quotes a mistake

  Scenario: Suggestions carry over
    Given I opened grammar's suggestions while correcting
    When I fix the last mistake
    Then "Strengthen your writing" shows the same suggestions, with no new AI call for them

  Scenario: Fixing a mistake while suggestions load loses neither
    When a fix is checked while suggestions are being fetched
    Then both are kept

  Scenario: Revising still waits for the corrections
    Given I still have mistakes to fix
    Then a revision can't be saved or handed in
