Feature: One try, then the answer, then a retry from memory
  Working through a test piece in the owner's Chrome on 2026-12-29 showed corrections testing the learner instead of
  teaching: "le premier temp" got the hint "Use the feminine expression for a first occasion", the answer came only
  after a third wrong check, and "ma soeur" was refused for its spelling after the grammar was put right. Someone who
  doesn't know an answer can't work it out from a hint.
  This supersedes the three tries and the hints in writing-try-first.feature, writing-inline-corrections.feature and
  writing-fix-highlights.feature, and the original text shown first on a finished piece in writing-revision-pass.feature.

  Rule: One wrong check gives the answer and the reason

    Scenario: A wrong check shows the answer
      Given I wrote "Le premier temp" and it should be "La première fois"
      When I check "Le premier temps"
      Then the box shows "Le premier temp → La première fois" and the reason under it
      And there is no "Not quite" hint, accent line or "A letter is missing"
      And the mistake stays red until I type the answer myself

    Scenario: Typing the answer moves me on
      Given the answer is shown
      When I type it
      Then the mistake turns green and the box moves to the next one

    Scenario: Mistyping the shown answer
      Given the answer is shown
      When I check something else
      Then the answer stays, the words that differ are highlighted, and no AI check is made

    Scenario: I don't know
      Given a mistake I haven't checked yet
      When I press "I don't know"
      Then the answer and the reason show straight away, with no AI check

    Scenario: A first look still gives nothing away
      When I open a mistake I haven't checked
      Then I see only its kind, such as "Agreement"
      And pausing on a wrong fix still shows nothing and counts no try

    Scenario: A different wording that is right is still accepted
      Given the suggested fix is "Mon père"
      When I check "Mon papa" and the AI says it is right
      Then it turns green

    Scenario: The AI check fails
      When I check a fix and the AI is unavailable
      Then what I typed is kept, an error explains it and no try is counted
      And "I don't know" still works

    Scenario: A piece already being corrected
      Given a mistake I had checked wrongly once before this change
      When I open it
      Then its answer is shown

  Rule: What I got right is counted

    Scenario: "oe" is as good as "œ"
      Given "mon soeur" should be "ma sœur"
      When I type "ma soeur"
      Then it turns green, and my text shows "ma sœur"

    Scenario: Accents don't hold back a grammar fix
      Given "etait tres beau" should be "était très belle"
      When I check "etait tres belle"
      Then it turns green, and I see "Right. Watch the accents: était très belle"

    Scenario: Accents are needed when they are the mistake
      Given "visite Montreal" is wrong only by its accents
      When I check "visité Montreal"
      Then the answer is shown

    Scenario: A partly right fix
      Given "les gens etait gentil" should be "les gens étaient gentils"
      When I check "les gens étaient gentil"
      Then the answer is shown, with "gentil" marked wrong and the rest of my words marked right

  Rule: The reason is in plain English

    Scenario: The teacher explains for someone who doesn't know the rule
      When a new piece is marked
      Then the teacher is told to say what my words mean or why they don't work, then why the correction does
      And to avoid grammar terms such as "indirect object", or explain them in everyday words
      And marking still takes one AI call

    Scenario: Pieces already marked keep their explanations

  Rule: Mistakes I was shown come back once, from memory

    Scenario: The retry starts when every mistake is green
      Given I was shown the answer to 3 of my 11 mistakes
      When the last mistake turns green
      Then "Try these again: 3" shows those 3, one at a time
      And each shows its sentence with a gap, and what I first wrote, but not the answer

    Scenario: I remember it
      When I type the right answer
      Then it turns green and the next one shows

    Scenario: I don't remember it
      When I check a wrong answer, or press "I don't know"
      Then the answer and the reason show, with "Next", and it doesn't come back again

    Scenario: Nothing to retry
      Given I fixed every mistake without being shown an answer
      Then there is no retry

    Scenario: The retry is never a trap
      When I press "Skip"
      Then I go on to my result, or to the revision if one is due

    Scenario: Leaving halfway
      Given I have retried 1 of 3
      When I leave and come back
      Then the other 2 are waiting

    Scenario: The retry changes no score
      Then my score, pass and level are the same whatever I answer
      And answers are compared with the correction, or the wording I had accepted, with no AI call

    Scenario: Pieces finished before this change don't reopen

  Rule: The correction box is easy to use

    Scenario: Enter checks my fix
      When I press Enter in the box
      Then it does the same as "Check", for the open mistake only

    Scenario: Check is inside the box
      Given I typed fixes for two mistakes
      When I press "Check" in one box
      Then only that mistake is checked, and the cursor stays in its field

    Scenario: Checking without changing anything
      When I press Check on my unchanged words
      Then I'm asked to change them or press "I don't know", and no try is counted

    Scenario: The box doesn't cover my text
      When I open a mistake on the first line of a long text
      Then the lines after it move down, and I can still read and click every other mistake
      And the same is true on a phone, without scrolling sideways

    Scenario: Highlighted words can be read
      Then red and green words have enough contrast to read easily, in both themes

    Scenario: Escape closes the box
      Given I have just pressed Check
      When I press Escape
      Then the box closes

  Rule: Finishing looks finished

    Scenario: A finished piece shows my corrected text
      When I finish a piece
      Then "Your text" shows the corrected version, with my fixes in green
      And clicking a fix shows what I first wrote and the reason

    Scenario: What I first wrote is still there
      When I choose "What I wrote"
      Then I see my original text with its mistakes in red
