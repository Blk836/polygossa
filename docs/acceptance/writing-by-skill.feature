Feature: Past writing by level and skill, a start page that leads with the next skill, and a clearer piece page
  Past writing was one list of the latest 20 pieces, so finished levels scrolled away. The start page explained the
  rules before saying what to practise, and an old piece opened halfway down with the learner's text near the bottom.
  Supersedes the start page's skill pills and rules text in writing-polish.feature, and the order of the result page in
  writing-one-try.feature. How pieces are marked, passed and chosen doesn't change, and nothing here calls the AI.

  Rule: The start page leads with the skill I practise next

    Scenario: The next skill
      Given I am at A2 and my next topic will practise "Tell what happened"
      When I open Writing
      Then I see "Your next skill", "Tell what happened" and one line saying what it practises
      And "Get today's topic" gives me a topic in that skill

    Scenario: The next topic is a review
      Given I am at A2 and my next topic is a review of "Describe a place" from A1
      Then the page says "Review · A1" and "Describe a place" in place of "Your next skill"

    Scenario: I already have a draft of today's topic
      Then the page shows the draft's skill, and the button says "Continue today's topic"

    Scenario: I have a topic to finish correcting or revising
      Then "Finish this piece before your next one" comes first, as it does now
      And I can't get a new topic, but I can still start free writing

    Scenario: My progress is one line until I open it
      Given I have passed 3 of 8 A2 skills twice
      Then I see "A2 · 3 of 8 skills" with a bar, and neither the skills nor the pass rule
      When I click "Show skills"
      Then I see each skill with its passes, such as "1 of 2", any skills to revisit, and what counts as a pass

    Scenario: Every pass shows in the bar
      Given I have passed "Tell what happened" once and "Make plans" twice
      Then the first skill's part of the bar is half full and the other's is full
      And the line still counts only skills passed twice

    Scenario: I have reached the top level
      Then the line says "C1 · top level for now"

    Scenario: The next skill can't be loaded
      Then I can still get today's topic, start free writing and read my past writing

  Rule: Past writing is grouped by level, then by skill

    Scenario: A tab for each level I have written at
      Given I have written 16 A1 topics and 3 free pieces, and I am now at A2
      Then the tabs are "A1 · 16 pieces", "A2 · none yet" and "Free writing · 3 pieces"
      And levels I haven't reached have no tab

    Scenario: It opens on the level I last wrote at
      Given my latest topic was A1 and I have just reached A2
      Then the A1 tab is open
      When I hand in my first A2 topic and come back
      Then the A2 tab is open

    Scenario: Skills in a level
      When I look at the A1 tab
      Then the skills I have written in are listed in teaching order, each with its pieces, newest first
      And each piece shows a short topic name, its date and its latest score
      And a piece I revised also shows its first score, such as "first try 14"

    Scenario: Passed and not passed
      Then a passed piece's score is green with a tick, and one that didn't pass has neither

    Scenario: A high score that isn't a pass
      Given a finished piece scored 18 / 20 but one part scored below 4
      Then it says "not a pass yet" beside its date, and a piece below 16 doesn't need to

    Scenario: A piece that isn't finished
      Then it says "Corrections to do", "Revision to do" or "Not graded yet"

    Scenario: A review of an earlier level
      Given I am at A2 and wrote a review of an A1 skill
      Then it is in the A1 tab under that skill, marked "Review"

    Scenario: Every piece is there, not only the latest 20
      Given I have handed in 45 pieces
      Then all 45 are in Past writing

    Scenario: A level with nothing in it
      When I open the A2 tab before writing at A2
      Then it says my A2 pieces will go here

    Scenario: Free writing
      When I open the "Free writing" tab
      Then I see my free pieces, newest first, with how each begins, its date and its score out of 15
      And a marked piece says "reads like A2", the AI's estimate, and is never listed under a level

    Scenario: Old timed tests
      Given I took a timed test at B1 before they were removed
      Then it is in a B1 tab under "Timed test"

    Scenario: I have only drafts, or nothing at all
      Then there is no Past writing section, as now

    Scenario: Only my own writing, in the language I'm learning
      Then pieces by other learners, or in another language, are never listed

    Scenario: On a phone
      Then each skill's name sits above its pieces, and nothing scrolls sideways

  Rule: An old piece opens at the top, and I can go back to where I was

    Scenario: Opening a piece from far down the list
      Given I have scrolled down Past writing
      When I open a piece
      Then the page is at the top, showing the topic and the score

    Scenario: Going back
      When I click "← Writing"
      Then the same tab is open, at the piece I opened

    Scenario: A piece can't be opened
      Then I see an error and the list stays

  Rule: My text comes right after my score

    Scenario: The order of the page
      When I open a finished piece
      Then I see the topic, the score, my text and then the score for each part

    Scenario: Optional tips start closed
      Given a part scored 5 / 5 and has optional tips
      Then it shows "See 1 optional tip", and the tip opens when I click it

    Scenario: Suggestions I can act on stay open
      Given a part scored below 5
      Then its suggestions are open, as they are now

    Scenario: Getting to the suggestions from the score
      Given my piece has 3 suggestions for parts below 5
      Then the score has a "3 suggestions" link that takes me down to them
      And there is no link while they load, or when there are none

    Scenario: Revising beside the suggestions
      When I click "Revise my writing" below the scores
      Then the revision box opens right under the suggestions, and they stay open

    Scenario: Nothing is lost
      Then I can still see what I first wrote, my first try, the fixes, the corrected text and audio, and revise

  Rule: Every topic has a short name, and every skill a description

    Scenario: Short topic names
      Then each of the 400 topics has its own name of at most 40 characters, such as "Your best friend"
      And the full instructions still show when I write and when I open the piece

    Scenario: Skill descriptions
      Then each of the 40 skills has one plain sentence for the learner, in English
