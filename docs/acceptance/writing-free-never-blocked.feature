Feature: Free writing is never held up, and never holds anything up

  Scenario: An uncorrected free piece doesn't block anything
    Given a free piece with corrections to do
    When I open Writing
    Then "Finish this piece before your next one" is not shown
    And I can start another free piece or get today's topic

  Scenario: I can still go back and correct a free piece
    Given a free piece with corrections to do
    When I open it from Past writing
    Then its corrections open with the fixes I already made kept

  Scenario: An unfinished topic doesn't block free writing
    Given a topic piece with corrections or a revision still to do
    When I open Writing
    Then I can start free writing
    But "Get today's topic" is locked

  Scenario: Topics still have to be finished in order
    Given a topic piece with corrections or a revision still to do
    When I open Writing
    Then "Finish this piece before your next one" shows that topic
    And asking for a new topic is refused

  Scenario: The notice skips free pieces
    Given an unfinished topic, and a newer free piece with corrections to do
    When I open Writing
    Then the notice shows the topic, not the free piece

  Scenario: An unfinished topic can be reached however much I write after it
    Given an unfinished topic, and more than 20 newer free pieces
    When I open Writing
    Then the notice still shows the topic
