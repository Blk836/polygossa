Feature: Accent buttons for writing without a special keyboard
  The owner's keyboard has no easy way to type accented letters, and pasting is off in Writing, so accented words
  could not be written at all.

  Scenario: The writing box has the language's accented letters
    Given I am writing in French
    Then under the box I see: é è ê ë à â ç î ï ô û ù ü œ « »
    When I click "é"
    Then "é" is typed where my cursor is, and the cursor stays after it, in the box

  Scenario: Capitals with Shift
    When I hold Shift (or turn on the "⇧" button)
    Then the buttons show capitals (É È Ç …) and type them

  Scenario: Correction boxes have them too
    When I click into a correction box
    Then the same accent row works there

  Scenario: Typing them still counts as my own writing
    Then the buttons work although pasting is off, and the draft is saved as usual

  Scenario: Each language gets its own letters
    Then Spanish shows á é í ó ú ñ ü ¿ ¡, German ä ö ü ß, Italian à è é ì ò ù, Portuguese á â ã à ç é ê í ó ô õ ú
    And Japanese, Chinese and Korean show no row (their input methods handle it)
