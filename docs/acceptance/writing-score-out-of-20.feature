Feature: A writing score is the sum of its criteria
  The page showed a score out of 100 beside four scores out of 5 that didn't add up to it: the AI gave the 100
  separately. The score is now the sum of the criteria, so it can always be explained.

  Scenario: A topic is scored out of 20
    Given a topic piece graded Task 4, Grammar 3, Vocabulary 4, Coherence 3
    Then the score shows "14 / 20"
    And under it: "Task 4 + Grammar 3 + Vocabulary 4 + Coherence 3"

  Scenario: Free writing is scored out of 15
    Given a free piece graded Grammar 4, Vocabulary 4, Coherence 3
    Then the score shows "11 / 15"

  Scenario: Passing a topic means 14 or more out of 20
    Given a topic piece scores 14 / 20 on the first try
    Then it counts as a pass on the ladder
    But 13 / 20 does not

  Scenario: The AI no longer gives a separate overall score
    When a piece is graded
    Then the grader is asked only for the criteria, and any overall number it sends is ignored

  Scenario: Past pieces show their sum too
    Given a piece graded before this change, including an old timed test
    Then its score is worked out from its saved criteria
    And the ladder uses the same total for past topics

  Scenario: History lists the score as a sum
    Then each past piece shows e.g. "14/20"
