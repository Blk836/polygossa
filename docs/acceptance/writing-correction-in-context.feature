Feature: Every correction leaves a correct sentence
  A learner wrote "je cuisine avec ma femme et parler en matiere de la journee" and was taught "je cuisine avec ma
  femme et parlons de la journée". The phrase was fixed on its own, but the sentence was still wrong: it needs "et nous
  parlons".

  Scenario: A correction is judged in its whole sentence
    When my piece is graded
    Then the teacher is told that each sentence must be fully correct once its corrections are applied
    And that a correction must include any word the sentence needs, such as a missing subject

  Scenario: My rewrite is judged in its whole sentence too
    When I rewrite a mistake in a way that is right alone but wrong in its sentence
    Then the teacher is told not to accept it, and to give me a hint

  Scenario: Pieces already graded stay as they are
    Given a piece graded before this change
    Then its corrections and score don't change
