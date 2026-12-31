Feature: Pick a topic to write from the topic map
  Learners passed a level on two topics per skill and saw eight more in each that they couldn't open. Picking one
  replaces the map's old "for viewing, not choosing" rule; the ladder still offers "Today's topic" when nothing is
  picked.

  Scenario: An untried topic at my level can be started
    Given I am at A2 and have not tried "Write to a friend about your last birthday"
    When I open "See all topics" and click that topic
    Then the writing page opens with that topic to write, with A2's minimum length
    And the topic shows as "Not tried" on the map until I hand it in

  Scenario: A picked topic counts towards my level like any other
    Given I picked an A2 "Tell what happened" topic
    When I hand it in and it passes
    Then "Tell what happened" shows one more pass, as if the ladder had chosen it
    And it is not marked "Review"

  Scenario: Untried topics in levels I've finished can be picked for practice
    Given I am at A2
    When I click an untried A1 topic
    Then I can write it
    And it never changes my A2 progress

  Scenario: Levels I haven't reached stay closed
    Given I am at A2
    When I open the B1 tab
    Then its untried topics can be read but not clicked

  Scenario: Untried topics look clickable
    Then an untried topic I can start shows a "Write" label and highlights on hover
    And one in a level I haven't reached shows neither

  Scenario: Topics I have written still open my piece
    When I click a topic I have written
    Then I see that piece with its corrections, as before

  Scenario: An empty draft gives way to the picked topic
    Given "Today's topic" is open with nothing written yet
    When I pick a different topic from the map
    Then I write the picked topic, and the empty draft is gone

  Scenario: Writing already started is never thrown away
    Given I have started writing "Today's topic" and not handed it in
    When I click a different untried topic
    Then I am told "Hand in or clear your current topic first", with a link to it
    And my unfinished writing is unchanged

  Scenario: Corrections still come first
    Given my last topic still has corrections to make or needs strengthening
    When I click an untried topic
    Then I am told to finish that one first, as when starting "Today's topic"

  Scenario: The ladder carries on afterwards
    Given I finished a topic I picked
    When I start "Today's topic"
    Then the ladder chooses it as usual, counting the topic I picked

  Scenario: A topic that doesn't exist or isn't allowed is refused
    When the app is asked to start a topic id that doesn't exist, or one in a level I haven't reached
    Then nothing is started and I see why
