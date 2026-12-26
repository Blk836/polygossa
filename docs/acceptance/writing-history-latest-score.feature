Feature: Past writing shows the latest revision's score
  The list kept showing the first try's score after a revision, while opening the piece showed the revision's.

  Scenario: A revised piece shows its latest score
    Given my piece first scored 15 / 20 and its latest revision scored 17 / 20
    When I look at Past writing
    Then the piece shows "17/20", the same score as when I open it

  Scenario: A revision that still doesn't pass
    Given my piece first scored 11 / 20 and its latest revision scored 14 / 20
    Then the piece shows "14/20", without "Passed after revision"

  Scenario: The latest revision scored lower than an earlier one
    Given a revision passed with 17 / 20 and a later one scored 14 / 20
    Then the piece shows "14/20" and still says "Passed after revision"

  Scenario: Free writing
    Given I revised a free piece and the revision was marked
    Then the piece shows the revision's score

  Scenario: The latest revision isn't marked yet
    Given my piece first scored 15 / 20 and its revision is saved but couldn't be marked
    Then the piece shows "15/20" until the revision is marked

  Scenario: A piece without a revision
    Then it shows its first score, or "–" if it was never marked

  Scenario: Nothing else changes
    Then the ladder, the topic map and my Writing level count scores as they did before
