Feature: The page keeps just enough room for an open fix box
  The fix box floats over the essay, so the page saves room under the clicked mistake for it. That room follows the
  box's real height, so the Check button sits right under the box: never far below it, never covered by it.

  Scenario: Check sits just below an open fix box
    Given a marked essay whose last word is a mistake
    When I open that mistake
    Then the Check button is no more than 24px below the bottom of the fix box

  Scenario: A tall fix box never covers Check
    Given a mistake with a long explanation, a "Not quite" hint and the answer shown
    When I open it on a narrow screen where the accent buttons wrap to two rows
    Then the Check button is fully below the fix box and can be clicked

  Scenario: Closing the box gives the room back
    Given a fix box is open below the last line
    When I press Escape
    Then the Check button moves back up under the essay
