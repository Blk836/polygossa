Feature: A writing level worth trusting, from models that keep working
  Every one of 26 markings of A1 topics said "A1", while the only free piece said "A2": the level follows the topic it
  was set. It has no definitions behind it, yet it can fail a topic. And OpenAI switches off GPT-4.1, GPT-4.1 mini and
  GPT-4o mini on 2027-01-14. This supersedes "writing at the topic's level" in writing-pass-rule.feature and
  writing-revision-pass.feature.

  Rule: The level is judged from the writing alone

    Scenario: The teacher knows what each level means
      When any piece is marked, free or topic
      Then the request describes what writing at each level from A1 to C2 shows, in range and in accuracy
      And it says to judge the level from the text, not from the topic's level or its scores

    Scenario: Ideas and accuracy at different levels
      Then the request says the level is the highest one the writing shows consistently in both, not its best sentence

    Scenario: Small mistakes don't hold the level down
      Given the first comparison rated B1 to C1 texts about a level low, blaming "frequent basic errors"
      Then the request says mistakes that leave the meaning clear never lower the level alone

    Scenario: A2 and B1 are told apart by how sentences connect
      Given raters gave B1 to short texts with many mistakes when their sentences built on each other
      Then the request says A2 is simple statements side by side, and B1 is sentences that justify, compare or set a
        condition, with a short example of each level from A1 to B2

    Scenario: The level comes with its reason
      When a piece is marked
      Then the level is given after the mistakes and scores, with one sentence saying what in the text shows it
      And the result says "Reads at roughly A2" with that sentence under it

    Scenario: Too short to tell
      Given a piece of fewer than 40 words
      Then no level is shown, and it says "Too short to judge a level"
      And its scores and corrections are as usual

    Scenario: The teacher gives no usable level
      Then the piece is still marked, with no level shown

    Scenario: Pieces marked before
      Then they keep their level, with no reason under it, and aren't marked again

  Rule: The level never decides a pass

    Scenario: Four in every part passes whatever the level
      Given a B1 topic piece scores 4, 4, 4, 4 and reads at A2
      Then it is a pass

    Scenario: A 3 in any part still doesn't pass
      Given a topic piece scores 5, 3, 5, 5
      Then the only reason given is "grammar needs at least 4 / 5"

    Scenario: The pages state the rule
      Then the start page and the revision step no longer mention writing at the topic's level

  Rule: Models are compared on writing whose level is known

    Scenario: The comparison includes known levels
      Given sample French texts rated by examiners, kept on this PC and not in the repository
      When I run the comparison with my key
      Then each model marks them as free writing, twice
      And the report shows for each model how often it gave the exact level, how often within one level, whether it
        tends high or low, and how often its two markings agree

    Scenario: The comparison checks that a topic's level no longer sways the answer
      Then each model also marks every text once as an answer to an A1 topic
      And the report shows how often the level stayed the same

    Scenario: Spotting words that aren't real is compared too
      Then each model sorts one fixed list of real and garbled French words
      And the report shows how many it got wrong each way

    Scenario: Jobs a learner waits for are timed
      Then each model checks the same right and wrong rewrites, and gives the meaning of the same words in sentences
      And the report shows how many rewrites it judged rightly, each meaning, and the time each took

    Scenario: My own pieces are left alone
      Then the comparison never reads or marks a piece written in the app

    Scenario: No sample texts
      Then it says where to put them, and asks nothing

    Scenario: It never spends more than the limit
      Given the comparison so far cost $1
      Then nothing more is asked for, and the report says it stopped early

  Rule: New level wording is adopted only if it does better on rated texts nobody tuned it on

    Scenario: Old and new wording side by side
      Given French learner texts rated by trained raters, kept on this PC, and new wording in a file beside them
      When I run the wording comparison with my key
      Then up to 40 texts of 40 words or more are marked once with the app's wording and once with the new one
      And the levels take turns, so stopping early still covers them all
      And the report shows for each wording how often it gave the exact level, how often within one, whether it tends
        high or low, and every text it got wrong with the reason given

    Scenario: The owner may still choose
      Given the first new wording got 22 of 40 texts exactly right against 19, one short of the 4 more asked for
      And it got 6 of 12 B1 texts right against 1, but 7 of 13 A1 texts against 10
      Then the owner chose it, since the learners here are around A2 to B1

    Scenario: It stops before the limit
      Given the next group of markings could take the cost past $1
      Then it isn't sent, and the report says it stopped early

    Scenario: Something is missing
      Given there is no key, no rated texts or no new wording
      Then it says what is missing, and sends nothing

  Rule: Nothing depends on a model that is being switched off

    Scenario: The defaults
      Then no job uses GPT-4.1, GPT-4.1 mini or GPT-4o mini unless the owner's settings name one
      And writing is marked by "gpt-6.1-terra", since in the comparison "gpt-6-luna" rated a C1 text B1 twice and missed
        more mistakes
      And every other job uses "gpt-6-luna", which spotted unreal words as well as GPT-4.1

    Scenario: The admin cost report uses the new prices
      When a job runs on its new model
      Then its cost is counted at that model's price

    Scenario: Meanings already saved
      Given a word's meaning was saved with the old model
      When I click that word in the same sentence again
      Then the saved meaning is shown without asking the AI
