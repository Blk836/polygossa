Feature: Writing topics stay at the learner's level
  Every fifth topic used to be a review from a lower level, and a failed review put that skill under
  "To revisit". Both are gone: topics always come from the learner's own level.

  Scenario: No step down after several writings
    Given I am at A2 and have written 4 pieces at A2
    When I get my next topic
    Then it is an A2 skill labelled "Your next skill", not "Review"

  Scenario: Many writings in a row stay at my level
    Given I am at B1 and have written 12 pieces at B1
    Then every topic I was given was a B1 skill

  Scenario: The "To revisit" list is gone
    Given I failed a review in the past
    When I open Writing
    Then the ladder shows no "To revisit" list

  Scenario: Past reviews stay in my history
    Given I wrote a review piece before this change
    Then it still appears in my past writing, labelled "Review"
    And it still doesn't count toward moving up

  Scenario: An unfinished review draft can still be finished
    Given I had started a review topic and not submitted it
    When I open Writing
    Then that draft is still there to finish
