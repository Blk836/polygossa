Feature: The fix box shows exactly what is wrong
  The marked part of the essay is often several words long, so that the sentence is right once it is fixed. Hunting
  through it for one wrong letter is proofreading, not French. So the fix box highlights the letter or word that is
  wrong. It never reacts to each keystroke: guessing until the red goes would replace thinking about the grammar.

  Rule: The highlight is as small as the mistake

    Scenario: A spelling or accent slip highlights the letter
      Given the mistake "Mon pere" should be "Mon père"
      When I open its box
      Then only the first "e" of "pere" is highlighted in the field

    Scenario: A wrong word is highlighted whole
      Given "je suis allé au maison" should be "je suis allé à la maison"
      When I open its box
      Then "au" is highlighted and nothing else

    Scenario: A wrong verb form counts as a wrong word
      Given "nous parler" should be "nous parlons"
      Then all of "parler" is highlighted, not just its ending

    Scenario: An extra word is highlighted whole
      Given "je suis bien allée" should be "je suis allée"
      Then "bien" is highlighted

    Scenario: A missing word or letter marks the gap
      Given "et parlons" should be "et nous parlons"
      Then a small marker shows between "et" and "parlons"
      And it doesn't say which word is missing

  Rule: Highlights help me start, and come back only when I ask

    Scenario: Editing a word clears its highlight
      When I change a highlighted word
      Then its highlight goes, whether or not my change is right
      And other highlights stay on their own words

    Scenario: Check highlights what is still wrong
      Given I typed a wrong fix
      When I press Check and it says "Not quite"
      Then what is still wrong in my new text is highlighted

    Scenario: A fix worded very differently from the suggestion gets no highlight
      Given I typed a wrong fix that shares almost no words with the suggested one
      When I press Check
      Then nothing is highlighted, and the hint explains what is wrong

    Scenario: Pausing while typing never adds a highlight
      Given I typed a wrong fix
      When I stop typing and it is checked quietly
      Then no highlight is added

    Scenario: A check that fails adds no highlight
      Given the AI check fails
      Then the highlights are as they were

    Scenario: The answer stays hidden
      Then the page is sent only the position of the mistake, not the correction, until three wrong tries as now

  Rule: Highlights stay on their letters

    Scenario: It stays lined up
      Given a phone-sized screen and a fix longer than the field
      When I scroll or type in the field
      Then each highlight stays on its own letters, in both themes

  Rule: A missing or wrong accent is told, not guessed
    "Missing accent on 'o' and 'e'" didn't help the owner, who doesn't know which accent goes where.

    Scenario: The box says which accent goes on which letter
      Given the mistake "probleme" is wrong only by its accent
      When I open its box
      Then the "e" is highlighted and the box says "Accents: e → è"
      And I still type it myself

    Scenario: An accent line goes once I edit its word
      When I change "probleme"
      Then "e → è" is no longer shown

    Scenario: Wrong words still hide their answer
      Given "la probleme" should be "le problème"
      Then the box tells me "e → è" but not that "la" should be "le"

    Scenario: Pieces already graded get it too
      Given a piece graded before this change
      Then its accent mistakes say which accent goes where, with no AI check

  Rule: The last right fix finishes the corrections
    This replaces the Finish button (writing-inline-corrections.feature: "When every mistake is green, the button
    finishes the piece").

    Scenario: The page moves on by itself
      When my last mistake turns green, by itself or after Check
      Then I see it green for about a second, with no button to press
      And then the finished piece shows, or the revision if one is due
