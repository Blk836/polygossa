Feature: Improve a part of my writing, by choice after a pass and once after a miss
  Grammar mistakes get corrections, but a 4 in vocabulary only gets a sentence of comment. Each part below 5 can now be
  opened for suggestions. After a pass that is my choice; after a miss, one revision is part of finishing the piece.

  Background:
    Given I am a Pro learner on Writing, learning French
    And I have fixed every mistake in my piece

  Rule: After a pass, improving is optional

    Scenario: Parts below 5 can be improved
      Given my topic piece passed with task 5, grammar 3, vocabulary 4, coherence 4
      Then grammar, vocabulary and coherence each have "Improve this"
      And task, at 5 / 5, does not
      And I can still click "Write another" straight away

    Scenario: Opening a part shows suggestions for that part
      When I click "Improve this" on vocabulary
      Then I see 2 or 3 suggestions about vocabulary, each pointing to a place in my text or something to add
      And they suggest what to try without writing the new sentence for me

    Scenario: Grammar suggestions show the patterns behind my mistakes
      When I click "Improve this" on grammar
      Then the suggestions group my mistakes by kind, such as missing accents, instead of repeating each correction

    Scenario: Suggestions are asked for once
      Given I have opened vocabulary's suggestions
      When I close and reopen them, or reload the page
      Then I see the same suggestions and no new AI call is made

    Scenario: I can revise with the suggestions beside me
      When I choose to revise
      Then the writing box holds my corrected text, with the suggestions still visible
      And my unfinished revision is kept if I leave and come back
      And leaving it unfinished doesn't stop me starting another piece

    Scenario: Free writing can be improved too
      Given a finished free piece with vocabulary 3
      Then vocabulary has "Improve this", and nothing is required, whatever the score

  Rule: After a miss, one revision is required

    Scenario: The parts that failed me must be strengthened
      Given my topic piece did not pass because grammar scored 2
      When I fix the last mistake
      Then I see "Strengthen your writing" with suggestions for grammar
      And I can't start another piece until I hand in a revision

    Scenario: When no single part failed, the weakest part is chosen
      Given my topic piece did not pass only because of its total or its level
      Then I get suggestions for its lowest-scoring part
      And if several parts tie for lowest, for at most two of them, in the order shown

    Scenario: One honest revision is enough
      When I hand in my revision
      Then the piece is finished, whatever the new scores
      And I can choose to improve it further or write another

    Scenario: A piece that misses with no mistakes still needs its revision
      Given my topic piece had no mistakes but did not pass
      Then I go straight to "Strengthen your writing"

    Scenario: The required step survives leaving
      When I leave Writing or reload before handing in my revision
      Then "Strengthen your writing" reopens with my text kept

    Scenario: Reviews follow the same rule
      Given a review piece that did not pass
      Then it needs one revision too

    Scenario: Pieces finished before this change don't reopen
      Given I finished a piece that did not pass before this change
      Then it stays finished, and improving it is optional

  Rule: A revision shows progress but doesn't change the pass

    Scenario: I see each part before and after
      Given vocabulary scored 4
      When I hand in a revision that scores 5 for vocabulary
      Then I see "Vocabulary 4 → 5", and every other part's before and after
      And a part that dropped is shown honestly

    Scenario: The first score decides the pass
      Given my piece did not pass at 13 / 20
      When my revision scores 17 / 20
      Then the topic map, ladder, history and Writing level still use 13 / 20
      And the result says the first score is the one that counts

    Scenario: Mistakes in a revision are shown, not forced
      Given my revision has 2 new mistakes
      Then I see them with their corrections, and don't have to rewrite them

    Scenario: My original stays readable
      Then the piece still shows what I first wrote, beside my latest revision

  Rule: A revision has to be a real change

    Scenario: Handing in just my corrections
      Given I fixed every mistake and changed nothing else
      When I hand in my first revision
      Then it is marked and gets its own scores

    Scenario: Handing in the same text is refused
      Given my piece had no mistakes to fix, or this version was already marked
      When I hand in my revision with nothing changed but spaces
      Then I'm told to change something first, and no AI call is made

    Scenario: The minimum length still applies
      When my revision is shorter than the topic's minimum
      Then I'm told how many words I need, and no AI call is made

    Scenario: Pasting stays off
      When I paste into the revision box
      Then nothing is pasted

  Rule: The AI failing never traps me

    Scenario: Suggestions can't be loaded
      Given the AI is unavailable or today's allowance is used up
      When suggestions are needed
      Then I see why and can try again
      And in the required step I can still revise using the teacher's comment on that part

    Scenario: A revision can't be marked
      Given the AI is unavailable or today's allowance is used up
      When I hand in a revision
      Then it is saved as "Not marked yet" with a way to mark it later
      And the required step counts as done, so I can start another piece

  Rule: AI is used sparingly

    Scenario: AI is used only when needed
      Then suggestions take one AI call for each part opened, or one for the whole required step
      And marking a revision takes one AI call
      And every call counts towards the daily AI allowance
