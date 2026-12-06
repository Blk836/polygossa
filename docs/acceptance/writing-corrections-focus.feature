Feature: Correcting a long list stays focused on what is left
  With 11 corrections, the accented letters sat under the last one, about 1,750 px down an 815 px window, so fixing
  "Mon pere" at the top meant scrolling past every other mistake to find "è" and back again (reproduced in the
  owner's Chrome on 2026-12-06). And corrections already fixed stayed in the list, so the owner had to keep
  scrolling past them to find what still needed work.

  Rule: The accented letters are beside the correction being typed

    Scenario: Clicking a correction box brings the accented letters under it
      Given a piece with 11 corrections to do
      When I click the rewrite box for correction 1
      Then the row of accented letters is directly under that box, on screen without scrolling
      And clicking "è" types it into that box at the cursor and keeps the cursor there

    Scenario: The row follows the box I move to
      Given the row is under correction 1
      When I click the rewrite box for correction 7
      Then the row is under correction 7 and no longer under correction 1
      And there is only ever one row on the page

    Scenario: Before any box is clicked, the row is under the first correction to do
      When the corrections open
      Then the row is under the first correction still to fix

    Scenario: Capitals still work wherever the row is
      Given the row is under correction 3
      When I hold Shift or switch Capitals on
      Then the row shows capitals and types them into correction 3

  Rule: A correction fixed while correcting fades out of the list

    Scenario: A right rewrite fades out after Check
      Given corrections 1 and 2 are still to do
      When I rewrite correction 1 correctly and press Check
      Then correction 1 fades out and leaves the list, and correction 2 moves up
      And "Corrections to do" counts down from 11 to 10
      And its part of my text above turns from red to green

    Scenario: A wrong rewrite stays
      When I rewrite correction 2 wrongly and press Check
      Then correction 2 stays in the list with "Not quite" and its hint

    Scenario: Fixed corrections stay gone when I come back
      Given I fixed 4 of 11 corrections and left the page
      When I open Writing again
      Then only the 7 still to do are listed, and the text above shows all 11 parts, 4 green and 7 red

    Scenario: With reduced motion it leaves without fading
      Given my system asks for reduced motion
      When a correction is fixed
      Then it leaves the list at once, with no fade

    Scenario: The last fix shows the finished piece as before
      When I fix the last correction
      Then the corrected text and the finished piece are shown, as before

  Rule: History still shows every mistake and its fix

    Scenario: A finished piece lists all its corrections
      Given I finished a piece that had 11 corrections
      When I open it from my writing history
      Then all 11 mistakes are listed, each with its correction and explanation
