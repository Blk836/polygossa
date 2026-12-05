Feature: Writing practice — free writing or a set topic, then every mistake must be rewritten
  The five-minute test goes. Writing becomes practice for learners who understand far more than they can produce:
  write about anything, or about a topic that gets harder as you improve. Either way, after submitting, every
  mistake has to be rewritten correctly before the piece is finished, so the correction is learnt, not skimmed.

  Background:
    Given I am a Pro learner on Writing, learning Spanish

  # --- Choosing a flow ---
  Scenario: Writing offers two ways to write
    When I open Writing
    Then I can choose "Free writing" or "Today's topic"

  Scenario: Non-Pro learners see the upgrade note
    Given I am on the free plan
    When I open Writing
    Then I see that Writing is part of Pro and cannot start either flow

  Scenario: There is no time limit anywhere in Writing
    When I write a free piece or a topic
    Then there is no clock, no countdown and no automatic hand-in
    And I can leave a draft and come back to it later, with my text kept

  Scenario: The timed test is gone
    When I open Writing
    Then there is no way to start a 5-minute test

  Scenario: A timed test left unfinished from before simply ends
    Given I had a timed test in progress when this ships
    When I open Writing
    Then it is not reopened, and it shows in history as "Not handed in"

  Scenario: Nobody picks a level
    When I open Writing
    Then there is no level picker in either flow
    And the only way to get harder topics is to pass 3 topics at my current level

  # --- Free writing ---
  Scenario: Free writing has no topic and no time limit
    When I choose "Free writing"
    Then I get an empty page with a running word count and no topic
    And I can submit once I have written at least one sentence (3 words, or 6 characters in Japanese/Chinese)

  Scenario: Submitting an empty or too-short free piece is refused
    When I submit 2 words
    Then I am told to write at least a sentence, and nothing is sent to the AI

  Scenario: Free writing is graded on language, not on a task
    When I submit a free piece
    Then it is graded on grammar, vocabulary and coherence, with no "task" score

  # --- Topic ladder ---
  Scenario: Everyone starts at A1
    Given I have never written a topic
    When I choose "Today's topic"
    Then I get the first A1 topic, whatever my Writing level
    And I can see which level I'm on and how far I am from the next one ("0 of 3 passed at A1")

  Scenario: A topic needs the level's minimum length
    Given my topic is at A1
    Then I can submit only once I have written at least 25 words

  Scenario: Topics get harder within a level and step up between levels
    Given I am at A1 with topics 01 and 02 done
    When I ask for a topic
    Then I get A1 topic 03
    When I pass a third A1 topic (first-try score of 70 or more)
    Then my next topic is the first A2 topic

  Scenario: A topic I don't pass doesn't move me up
    Given I am at A1 with 2 passed
    When my piece scores 60 on the first try
    Then I stay at "2 of 3 passed at A1" and the next topic is the next A1 topic

  Scenario: Running out of topics at a level brings back the oldest ones
    Given I have done all six A1 topics without passing three
    When I ask for a topic
    Then I get the A1 topic I did longest ago

  Scenario: At the top level I keep getting C2 topics
    Given I passed three C2 topics
    Then my next topic is still C2

  Scenario: The topic can't be swapped
    Given I have a topic I haven't submitted
    When I ask for a topic again
    Then I get the same one, with my draft

  # --- Forced corrections (both flows) ---
  Scenario: Grading uses the writing model
    When my piece is graded or my rewrites are checked
    Then the AI call uses the writing model (gpt-4.1 by default), at temperature 0

  Scenario: After grading I must correct each mistake before the piece is finished
    Given my submitted piece has 3 mistakes
    When grading finishes
    Then I see my score and my text with the 3 mistakes highlighted
    And each mistake has its explanation and an empty box to rewrite that part, without the correct answer shown
    And the corrected text is hidden
    And the piece shows as "Corrections to do: 3"

  Scenario: Only real mistakes have to be corrected
    Then spelling, grammar and wrong-word errors must be rewritten
    But style suggestions are shown as optional tips and don't block finishing

  Scenario: A rewrite matching the suggested correction is accepted without asking the AI
    When I type exactly the suggested correction (ignoring extra spaces) and click "Check"
    Then that mistake is marked fixed and no AI call is made

  Scenario: A different but valid rewrite is accepted
    When I type another correct way of fixing it and click "Check"
    Then the AI checks all my unmatched rewrites in one go
    And the valid ones are marked fixed

  Scenario: A wrong rewrite must be tried again
    When my rewrite is still wrong
    Then I see "Not quite" with a short hint and must try again

  Scenario: After 3 wrong tries the answer is shown, and I still have to type it
    Given I have got one mistake wrong 3 times
    Then the correct form is shown
    And the mistake is fixed only once I type it myself, without asking the AI

  Scenario: Pasting is off in the writing box and the correction boxes
    When I paste
    Then nothing is pasted

  Scenario: Correcting everything finishes the piece
    When the last mistake is fixed
    Then the full corrected text appears
    And the piece shows as finished in my history

  Scenario: A piece with no mistakes is finished straight away
    When my piece is graded with no mistakes
    Then it is finished with no correction step

  Scenario: I can't move on while corrections are pending
    Given a piece has corrections still to do
    When I leave Writing and come back, or reload
    Then the correction step reopens with the fixes I already made kept
    And I cannot start a new free piece or topic until it is finished

  # --- Failures ---
  Scenario: If grading fails, my writing is saved and I'm not blocked
    When the AI is unavailable after I submit
    Then my writing is saved as "Not graded yet" with "Grade it now"
    And I can start another piece

  Scenario: If the check fails, my rewrites are kept
    When the AI is unavailable while checking my rewrites
    Then my typed rewrites stay in their boxes, I see an error, and I can click "Check" again
    And exact matches are still accepted

  Scenario: Without an AI key the feature says so instead of breaking
    Given the app has no AI configured
    When I submit
    Then my writing is saved and I'm told grading isn't available

  # --- History and level ---
  Scenario: History shows both kinds, including old timed tests
    Then past pieces are listed as "Free", "Topic · A1" or "Test · B1" (old timed tests), with score and status
    And old timed tests stay readable as they are

  Scenario: Topic pieces count toward my Writing level, free pieces don't
    When a topic piece is graded
    Then it counts toward my Writing level as tests did
    But a free piece doesn't, since its length and subject are unconstrained
