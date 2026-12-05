Feature: A writing level is passed by showing every skill it requires, twice
  Three passes on any three topics could pass a level on descriptions alone. The owner wants confidence that they
  are solidly at a level, so each level (A1 to C1 for now) is made of the writing skills the CEFR describes for it,
  each with ten topics, and moving up needs two passes in every one of them.

  Scenario: Each level has its skill areas, each with ten topics
    Then A1, A2, B1, B2 and C1 each have about eight skill areas taken from the CEFR writing descriptors
    And every skill area has ten different topics, written in English for every language
    And C2 is not offered for now

  Scenario: A pass is 15 out of 20 on the first try
    Given a topic piece scores 15 / 20
    Then it is a pass for its skill area
    But 14 / 20 is not

  Scenario: Moving up needs two passes in every skill area
    Given I have two passes in 7 of 8 B1 skill areas and one in the last
    Then I stay at B1, and the page shows "B1 · 7 of 8 skills" with each skill's passes
    When I pass the last skill a second time
    Then my next topic is from B2

  Scenario: The next topic is from the skill I have passed least
    Given I am at B1 with "Give and justify an opinion" passed twice and "Write a formal request" not yet
    When I ask for a topic
    Then it is from a B1 skill with the fewest passes: one never practised first, in the order the skills are
      listed, else the one practised longest ago, so a failed skill comes back after the others rather than at once
    And within that skill, a topic I haven't done, else the one I did longest ago

  Scenario: The topic says which skill it practises
    When I get a topic
    Then it shows its level and skill, e.g. "Topic · B1 · Give and justify an opinion"

  Scenario: Every fifth topic is a review from a lower level
    Given I am at B1 and have had four topics since the last review
    When I ask for a topic
    Then it is marked "Review · A2" and comes from an A2 or A1 skill, the one practised longest ago
    And it doesn't count toward my B1 progress

  Scenario: A failed review marks that skill to revisit
    When I score under 15 / 20 on a review
    Then the start page lists that skill under "To revisit", and I stay at my level
    When I later pass a review in that skill
    Then it leaves "To revisit"

  Scenario: A1 has nothing to review
    Given I am at A1
    Then every topic is from A1

  Scenario: The grader knows the skill and what each score means at the level
    When a topic piece is graded
    Then the grader is told the skill being practised and a short guide to what 1-5 means at that level
    And the task score reflects whether that skill was shown

  Scenario: Minimum lengths follow the DELF writing tasks
    Then a topic needs at least A1 50, A2 80, B1 160, B2 250, C1 250 words (twice as many characters in Japanese and Chinese)
    And there is no maximum beyond the existing size limit

  Scenario: C1 is the top for now
    Given I have two passes in every C1 skill area
    Then the page says I have reached the top level for now, and topics keep coming from C1

  Scenario: Topics written before this change keep their passes
    Given topic pieces from before this change
    Then each counts for the skill area its topic now belongs to
