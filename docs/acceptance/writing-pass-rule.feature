Feature: A pass means the piece is solid at its level, and every topic practises what its skill claims
  The owner is learning French with the AI as their teacher. A pass decides when the teacher moves them on, so it
  must not be carried by three strong scores over a weak one, nor given when the teacher itself says the writing is
  below the topic's level. And a topic must make the learner use what its skill practises.
  This supersedes "A pass is 15 out of 20 on the first try" in writing-skill-ladder.feature.

  Rule: A pass needs 15 / 20, at least 3 / 5 in every part, and writing at the topic's level

    Scenario: A solid piece at its level passes
      Given a B1 topic piece scores task 4, grammar 4, vocabulary 4, coherence 3 (15 / 20)
      And the teacher says it reads at about B1
      Then it is a pass for its skill

    Scenario: Strong scores can't carry a weak part
      Given a B1 topic piece scores task 5, grammar 2, vocabulary 4, coherence 4 (15 / 20)
      Then it is not a pass
      And the result says "Not a pass yet: grammar needs at least 3 / 5"

    Scenario: The total still has to reach 15
      Given a B1 topic piece scores 3, 4, 3, 4 (14 / 20)
      Then it is not a pass
      And the result says "Not a pass yet: a pass needs 15 / 20"

    Scenario: Writing that reads below the topic's level doesn't pass
      Given a B1 topic piece scores 16 / 20 with every part at least 3
      And the teacher says it reads at about A2
      Then it is not a pass
      And the result says "Not a pass yet: this is a B1 topic and your writing reads at about A2"

    Scenario: Writing that reads above the topic's level passes
      Given a B1 topic piece scores 16 / 20 with every part at least 3, and reads at about B2
      Then it is a pass

    Scenario: When the teacher gives no level, the scores decide
      Given a B1 topic piece scores 16 / 20 with every part at least 3, and the grade has no readable level
      Then it is a pass

    Scenario: Several reasons are all shown
      Given a B1 topic piece scores 13 / 20 with grammar 2 and reads at about A2
      Then the result lists all three reasons, so I know everything to work on

    Scenario: A pass says so
      Given a topic piece passes
      Then the result says "Pass: counts towards “Give and justify an opinion”"

    Scenario: Reviews use the same rule
      Given a review piece from A2 scores 16 / 20 with grammar 2
      Then the review is not passed and that A2 skill is marked to revisit
      And the result says "Review not passed: grammar needs at least 3 / 5"

    Scenario: The topic map and the ladder agree with the result
      Given a piece that scores 16 / 20 but doesn't pass
      Then the topic map shows it as tried (16/20, no tick), not passed
      And it doesn't count towards the skill's two passes

    Scenario: The start page states the rule
      Then the start page says "Score 15/20, with at least 3 in every part and writing at the topic's level, twice in
        every skill to move up"

    Scenario: Free writing is unchanged
      Given a free-writing piece
      Then it shows its score and level as before, with no pass line

    Scenario: The rule applies to pieces already written
      Given I passed a B1 skill earlier with a piece scoring grammar 2
      When the new rule is in place
      Then that piece no longer counts as a pass, and the ladder and topic map show my progress by the new rule

  Rule: A skill that practises a structure requires it

    Scenario: Skills with a target structure name it
      Then these skills name the structure the writer must use:
        | level | skill                        | structure                                                     |
        | A1    | Describe a place             | there is / there are and prepositions of place                |
        | A1    | Talk about your routine      | the present tense with times and frequency words              |
        | A1    | Say what you're going to do  | a near-future form                                            |
        | A2    | Tell what happened           | past tenses with sequence words                               |
        | A2    | Compare things               | comparatives and superlatives                                 |
        | A2    | Give directions and instructions | imperatives                                               |
        | A2    | Then and now                 | a habitual past form (such as "used to" or the imperfect)     |
        | B1    | Report what someone said     | reported speech with its tense changes                        |
        | B1    | Hopes and plans with reasons | conditional sentences                                         |
        | B2    | Imagine what would happen    | present and past conditionals                                 |
        | B2    | Tell a complex story         | a past-before-the-past form (such as the pluperfect)          |

    Scenario: Avoiding the structure caps the task score
      Given a B1 "Report what someone said" piece that only quotes people directly
      Then the teacher is told to give task at most 2 when the structure is never used
      And so the piece can't pass, and the summary says to use reported speech

  Rule: Every topic fits its level and skill, names its points and doesn't repeat another

    Scenario: No A1 topic needs the past tense
      Then A1-02 (message about your day), A1-04 (holiday postcard) and A1-person-04 (your teacher) are rewritten in
        the present tense

    Scenario: Topics practise the skill they are filed under
      Then B2-01 and B2-06 ("Argue for and against") ask for both sides and a reasoned view
      And B2-03 asks for the arguments on both sides, not one advantage and one disadvantage
      And B2-02 ("Persuade a reader") asks the writer to anticipate an objection and answer it
      And C1-03 ("Handle a delicate letter") is a genuinely delicate situation, not a plain complaint
      And C1-06 ("Summarise and evaluate") gives positions to summarise

    Scenario: No near-duplicate topics
      Then B2-04 no longer repeats B2-narrative-02 ("a decision that changed your life")
      And C1-03 no longer repeats B2-complaint-01 (a train company and compensation)

    Scenario: Popular subjects aren't recycled across many topics
      Then no subject appears in more than two topics from B2 up: car-free centres, the four-day week, working from
        home, tourism in popular cities, renting or buying a home

    Scenario: Every topic names the points to cover
      Then every topic lists at least two points to cover, so the task score checks something concrete
      And topics like "Discuss." or "Write an open letter about affordable housing" are rewritten with their points

    Scenario: Existing pieces keep their topic
      Given I wrote a piece for a topic that is now reworded
      Then my piece still shows the wording I answered, and its pass still counts for the same skill

    Scenario: The topic bank's shape is unchanged
      Then each of A1 to C1 still has its eight skills with ten topics each, and every topic keeps its id and skill
