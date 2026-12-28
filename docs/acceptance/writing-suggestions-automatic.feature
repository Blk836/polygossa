Feature: Every part's suggestions fill in by themselves once a piece is marked
  Each part got a score, but its suggestions stayed behind "Improve this" and cost one AI call per part opened. They
  now load together, in one call, and are shown open. This supersedes "opening a part" and "one AI call for each part
  opened" in writing-improve.feature; what a suggestion may say, and when revising is allowed, doesn't change.

  Scenario: Suggestions fill in after the scores
    Given my piece scored task 5, grammar 3, vocabulary 4, coherence 4
    When it has been marked
    Then I see the scores without waiting for suggestions
    And grammar, vocabulary and coherence then show their suggestions without a click
    And task, at 5 / 5, has none

  Scenario: They are there while I still have mistakes to fix
    Given my piece has mistakes to fix
    Then the corrections screen fills in the suggestions too, without giving away a correction

  Scenario: One call covers every part, once
    When the suggestions load
    Then one AI call was made for all the parts below 5
    And reloading the page, or two requests at once, makes no other call

  Scenario: I can hide a part's suggestions
    When I click "Hide" on vocabulary
    Then its suggestions close, and "Improve" opens them again

  Scenario: One button to revise
    Given my piece is corrected and every part's suggestions are open
    Then there is one "Revise my writing" button, beside the score, not one in each part

  Scenario: Fixing a mistake doesn't wait for suggestions
    Given the suggestions are still loading
    When I fix a mistake
    Then the fix is saved at once, and neither is lost

  Scenario: Suggestions about a text I have since revised are dropped
    Given the suggestions are still loading
    When my revision is marked first
    Then the late suggestions aren't shown for the revision

  Scenario: A marked revision gets its own suggestions
    When my revision is marked and has parts below 5
    Then suggestions about the revision fill in the same way

  Scenario: Suggestions can't be loaded
    Given the AI is unavailable or today's allowance is used up
    Then I see why once, with "Try again", and my scores and corrections still work

  Scenario: The AI has nothing usable for one part
    Given the reply has suggestions for grammar but none for vocabulary
    Then grammar's are shown and vocabulary says there are none, with "Try again"
    And reloading doesn't ask the AI again by itself

  Scenario: An older piece
    Given a piece marked before this change, with suggestions missing
    When I open it
    Then its suggestions are filled in once
