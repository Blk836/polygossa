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
