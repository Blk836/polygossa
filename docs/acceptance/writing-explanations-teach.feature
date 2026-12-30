Feature: A correction's explanation teaches something
  "plusiers" was corrected to "plusieurs" with the explanation "This is the correct spelling.", which tells the learner
  nothing about what was wrong or how to get it right next time.

  Scenario: A spelling mistake is explained
    When my piece is marked
    Then the teacher is told that each correction's explanation names what was wrong, such as a missing letter

  Scenario: A rule is given when there is one
    When my piece is marked
    Then the teacher is told to state the spelling or grammar rule when the mistake follows one

  Scenario: Empty explanations are ruled out
    When my piece is marked
    Then the teacher is told never to explain only that the correction is right or is the correct spelling

  Scenario: Pieces already marked stay as they are
    Given a piece marked before this change
    Then its explanations don't change
