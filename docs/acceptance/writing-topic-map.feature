Feature: See every writing topic and my progress through them
  With 400 topics in 40 skill areas, the start page's one-level summary isn't enough to see what's done and what's
  coming. The map is for looking, not choosing: the ladder still decides the next topic.

  Scenario: One tab per level, opening on mine
    Given I am at B1
    When I open "See all topics"
    Then I see tabs A1 to C1, with B1 open and marked "Current · 5 of 8 skills"
    And A1 and A2 are marked "Done", B2 and C1 "Not reached yet"

  Scenario: Each skill shows its passes and its ten topics
    Then each skill area shows "<skill> · <passes> of 2" and its ten topics

  Scenario: Each topic shows how I did
    Then a topic I haven't written says "Not tried"
    And one I wrote but didn't pass shows my first-try score, e.g. "12/20"
    And one I passed shows "✓" and its score, e.g. "✓ 16/20"
    And a topic written as a review is marked "Review"
    And a topic I only have a draft of still says "Not tried"

  Scenario: Opening a topic I wrote shows that piece
    When I click a topic I have written
    Then I see that piece with its corrections and audio

  Scenario: The map is for viewing, not choosing
    Then there is no way to start a topic from this page
    And "Today's topic" still comes from the ladder

  Scenario: Levels I haven't reached can be browsed
    When I open the C1 tab
    Then I can read its skills and topics, all marked "Not tried"

  Scenario: Only my own writing, in the language I'm learning
    Then pieces by other learners, or in another language, never show on my map
