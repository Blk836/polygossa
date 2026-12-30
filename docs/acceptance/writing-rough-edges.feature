Feature: Rough edges of the correction flow
  Found by correcting a real piece on 2026-12-29. Supersedes "The page moves on by itself" in
  writing-fix-highlights.feature: after the last mistake, I press Continue.

  Rule: The last explanation waits for me

    Scenario: I fix the last mistake
      When my last mistake turns green
      Then its explanation, and any accent reminder, stays until I press "Continue"
      And "Continue" has the cursor, so Enter moves on

    Scenario: What comes next
      When I press "Continue"
      Then I go to the memory round, the revision or the result, whichever is due

    Scenario: I leave without pressing Continue
      Then coming back opens whatever is due next

  Rule: My own right wording is kept

    Scenario: The AI accepts a different right wording
      Given the correction of "va visiter moi" is "va me rendre visite"
      When I check "va venir me voir" and it is accepted
      Then my text shows "va venir me voir"
      And I see "Also: va me rendre visite" with the explanation

    Scenario: The finished text
      Then my text shows "va venir me voir", and clicking it shows "Also: va me rendre visite"

    Scenario: The memory round's sentences
      Then a sentence that contains it shows my wording

    Scenario: Only accents or œ differ
      When I check "etait tres belle" for "était très belle"
      Then my text shows "était très belle", with no "Also"

  Rule: A miss in the memory round is clear

    Scenario: A wrong answer
      When I check "un pomme gratuite" for "une pomme gratuite"
      Then the sentence shows "une pomme gratuite" in green
      And above it I see "You typed: un pomme gratuite"

    Scenario: I don't know
      Then there is no "You typed" line, even if I had started typing

  Rule: The whole box is on screen

    Scenario Outline: The box opens near the bottom of the screen
      When I open a mistake <how>
      Then its Check button is visible without scrolling, clear of the top and bottom bars

      Examples:
        | how                                |
        | by clicking it                     |
        | by fixing the one before it        |
        | on a phone                         |

    Scenario: The answer makes the box taller
      When a wrong check shows the answer
      Then the Check button is still visible

    Scenario: I scroll away
      Then the page stays where I put it
