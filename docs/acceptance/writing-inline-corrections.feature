Feature: Mistakes are fixed inside the essay, and a right fix is accepted as soon as it is typed
  The owner found the list of mistakes, one box each, ugly and hard to follow against what they wrote. They want
  the mistakes marked inside their own text, fixed there, accepted as soon as the fix is right, with the button at
  the bottom kept for a final review and sign-off. This replaces the list of correction boxes
  (writing-corrections-focus.feature: the accent row under the box, fixed ones fading out of the list).

  Rule: Mistakes are marked and fixed inside the essay

    Scenario: The essay is shown with every mistake still to fix marked in red
      Given a graded piece with 11 corrections to do
      Then my text is shown as I wrote it, each mistake marked in red
      And there is no separate list of correction boxes
      And "Corrections to do: 11" is above the text

    Scenario: Hovering a mistake previews what's wrong
      When I hover over a red mistake
      Then its explanation shows, e.g. "Missing accent on 'père'."

    Scenario: Clicking or tapping a mistake opens a box under it to fix it
      When I click "Mon pere"
      Then a box opens under it with the explanation, a field holding the mistaken words to edit, and the row of
        accented letters
      And the field has the cursor, and the accented letters type into it
      And only one box is open at a time

    Scenario: A mistake that can't be found in the text is still fixable
      Given the teacher quoted a mistake that doesn't appear exactly in my text
      Then it is listed under the text as "Also fix: “…”" and clicking it opens the same box

    Scenario: Moving between mistakes with the keyboard
      Given the box for mistake 1 is open
      When I press Tab
      Then the box for the next red mistake opens
      And Escape closes the box

  Rule: A right fix is accepted without pressing anything

    Scenario: Typing exactly the suggested fix turns it green at once
      Given the suggested fix for "Mon pere" is "Mon père"
      When I type "Mon père" in its box
      Then within a moment it turns green and "Mon père" replaces "Mon pere" in my text
      And no AI check is made for it
      And "Corrections to do" counts down by one
      And the box moves to the next red mistake

    Scenario: A different right wording is accepted after I pause
      Given the suggested fix is "Mon père" and I type "Mon papa"
      When I stop typing for about a second and a half
      Then the AI checks it quietly, and if it is right it turns green as above

    Scenario: A wrong fix stays red, with no warning and no try counted while I type
      When I type "Mon perre" and stop typing
      Then the mistake stays red and the box stays open
      And no "Not quite" is shown and no try is counted

    Scenario: The same text is never checked twice
      Given "Mon perre" was checked quietly and wasn't right
      When I pause again without changing it
      Then it isn't checked again

    Scenario: Fixes typed but not yet accepted are kept
      Given I typed a fix that isn't accepted yet and left the page
      When I come back to Writing
      Then the mistake is still red and its box holds what I typed

  Rule: The button at the bottom is the review and sign-off

    Scenario: Check reviews every typed fix still red
      Given 3 mistakes are still red, 2 with something typed
      When I press "Check" at the bottom
      Then the 2 typed fixes are checked, each wrong one counts a try and is marked "Not quite" with its hint in its box
      And the untouched one is left as it was

    Scenario: After three wrong tries the answer is shown, as before
      Given a mistake has had three wrong tries
      When I open it
      Then its box shows "The correction is “…”. Type it to finish."

    Scenario: When every mistake is green, the button finishes the piece
      Given every mistake is green
      Then the button reads "Finish"
      When I press it
      Then the finished piece shows, with the corrected text and every mistake with its fix, as before

    Scenario: A check that fails keeps what I typed
      Given the AI check fails
      Then my typed fixes stay in their boxes and an error explains it, and nothing turns green or counts a try

  Rule: It works on a phone

    Scenario: Tapping a mistake on a phone opens its box without the page jumping
      Given a phone-sized screen
      When I tap a red mistake
      Then its box opens under it, fits the screen without sideways scrolling, and the field has the cursor
