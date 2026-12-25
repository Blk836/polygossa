Feature: A piece can be improved until it passes
  Strengthening a missed piece earned nothing: the first score decided for good. Typing every fix and rewriting the weak
  parts is where the learning happens, so a revision that reaches the pass mark now passes the piece. The bar itself goes
  up. This supersedes "The first score decides the pass" in writing-improve.feature and the 15 / 20 rule in
  writing-pass-rule.feature.

  Rule: A pass needs at least 4 / 5 in every part, so 16 / 20, and writing at the topic's level

    Scenario: Four in every part passes
      Given a B1 topic piece scores 4, 4, 4, 4 and reads at B1
      Then it is a pass

    Scenario: A 3 in any part doesn't
      Given a topic piece scores task 5, grammar 3, vocabulary 5, coherence 5
      Then it is not a pass
      And the result says "Not a pass yet: grammar needs at least 4 / 5"
      And grammar is the part to strengthen

    Scenario: The start page states the rule
      Then it says "Score 16/20, with at least 4 in every part and writing at the topic's level, twice in every skill to
        move up. A piece that misses can still pass with a revision."

    Scenario: The rule applies to pieces already written
      Given I passed a skill earlier with grammar 3
      Then that piece no longer counts, until a revision of it passes

  Rule: A revision that reaches the same bar passes the piece

    Scenario: A missed piece passes after revision
      Given my piece scored 11 / 20
      When my revision scores 4, 4, 4, 4 at the topic's level
      Then the result says "Passed after revision: 11 → 16" and which skill it counts towards
      And the ladder and topic map count it like any other pass, and the map shows ✓ 16/20

    Scenario: A revision that still misses says why, and I can try again
      Given my revision scores vocabulary 3
      Then the result says it doesn't pass yet because "vocabulary needs at least 4 / 5"
      And I can choose "Revise again", or write another piece

    Scenario: A later, weaker revision doesn't take the pass away
      Given a revision of my piece passed
      When I revise again and score lower
      Then the piece is still passed

    Scenario: A review can pass after revision
      Given a review piece missed and its revision reaches the bar
      Then its skill is no longer marked to revisit

    Scenario: Revisions handed in before this change count
      Given a piece I revised before this change, whose revision reaches the bar
      Then it is passed

    Scenario: My Writing level still uses first scores
      When a revision passes
      Then my Writing level doesn't change

    Scenario: Free writing has no pass
      When I revise a free piece
      Then no pass line appears

  Rule: Every writing screen has a way back

    Scenario: Back is at the top of every piece
      Given I'm writing, correcting, strengthening or looking at a result
      When I click "← Writing"
      Then I'm on Writing's start page, with my work saved

    Scenario: The way back looks like the rest of the app
      When I open a piece
      Then "← Writing" is the same small grey text link as on the All topics page, in the same place

    Scenario: An unfinished piece can be picked up again
      Given I went back from a piece with corrections or a revision still to do
      Then the start page shows it with "Continue", and I can't start another piece until it's finished
      When I click "Continue"
      Then I'm back where I was

    Scenario: Leaving while a piece is being marked doesn't pull me back
      Given I submitted a piece and clicked "← Writing" before the marking finished
      When the marking finishes
      Then I stay on the start page

  Rule: After a revision, advice is about the revision

    Scenario: Suggestions are made again for the revised text
      Given I read the vocabulary suggestions for my first text and handed in a revision
      When I click "Improve this" on Vocabulary
      Then I get new suggestions, made from my revision, its scores and its mistakes
      And opening them again asks the AI nothing more

    Scenario: The parts shown to improve are the revision's
      Given my revision scored vocabulary 3 where my first try scored 2
      Then the Vocabulary row shows 3 / 5 and ↑1, with its new comment and "Improve"
      And nothing under "Your first try" can be improved

    Scenario: A part that lost marks can be improved, one that reached 5 can't
      Given my revision scored vocabulary 5 and coherence 3
      Then "Improve this" is on Coherence and not on Vocabulary

    Scenario: Suggestions kept from before this change
      Given a piece I already revised still has the suggestions for my first text
      Then they are no longer shown, and "Improve this" gets new ones

    Scenario: A revision that couldn't be marked
      Given my revision is saved but not marked yet
      Then the suggestions for my first text stay until it is marked

  Rule: A result shows only the latest version, and folds the rest away

    Scenario: One score, one row per part, one copy of my text
      When I open a finished piece
      Then the score, whether it passes, the summary and "Revise again" are at the top
      And each part is one row with its score, its change from my first try and its comment
      And my text is shown once

    Scenario: Several parts short of a pass
      Given two or more parts scored under 4
      Then the result says "Not a pass yet: every part needs at least 4 / 5" once

    Scenario: Mistakes are marked in my text
      When I click a marked mistake
      Then its fix and the reason show under the text, and clicking it again hides them
      And a mistake that can't be found in the text is listed under it

    Scenario: The rest opens when I ask
      Then "Tips" and "Your first try: 11 / 20" are closed until I click them
      And my first try holds its scores, my first text with its mistakes, and the corrected text with audio
      And a piece without a revision has "Corrected text and audio" instead

    Scenario: The result on a phone
      Then the page doesn't scroll sideways
