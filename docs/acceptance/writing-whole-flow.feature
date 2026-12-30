Feature: Advice stays useful from the first marking to the revision
  Found by going through a topic piece and a free piece from start to finish on 2026-12-30. Each screen matched its own
  scenarios, but nobody had followed the advice from one screen to the next. Supersedes "suggestions for grammar" alone
  in writing-improve.feature, "the other parts don't quote a mistake" in writing-own-words.feature, and the separate
  Tips section in writing-revision-pass.feature and writing-fair-remarking.feature.

  Rule: No part loses its suggestions when I revise

    Scenario: Only grammar failed me
      Given my topic piece scored task 4, grammar 3, vocabulary 4, coherence 4
      When I have fixed every mistake
      Then "Strengthen your writing" shows the suggestions for all four parts
      And grammar comes first and is marked "Needed to pass"
      And no new AI call is made for suggestions I already had

    Scenario: A part scored 5
      Then it has no suggestions, unless it has a tip

    Scenario: Suggestions for one optional part are missing
      Then that part says there are none, with "Try again"
      And trying again asks for that part, and I can revise meanwhile

    Scenario: Suggestions can't be loaded
      Then I see why once, each part shows the teacher's comment, and I can still revise

  Rule: Advice doesn't ask me to fix what I have fixed

    Scenario: A grammar suggestion about a mistake I fixed
      Given I fixed "grand" with "grande"
      When I revise, or read the result
      Then the suggestion shows "grand → grande" as fixed
      And grammar says "You've fixed these. Watch for them in anything new you write."

    Scenario: Grammar also suggests something that was never a mistake
      Then that suggestion comes first, and "You've fixed these" is said only of the ones below it

    Scenario: I fixed it with my own accepted wording
      Then the suggestion shows my wording

    Scenario: While I am still correcting
      Then the suggestion quotes the mistake as I wrote it, and doesn't show the answer

  Rule: Every suggestion says which words it is about

    Scenario: The words contain a mistake I haven't fixed
      Given a coherence suggestion is about "Nous allons a la plage" and "a la plage" is a mistake
      Then it quotes "Nous allons a la plage" as I wrote it, and doesn't give the answer away

    Scenario: I have since fixed that mistake
      Then it quotes "Nous allons à la plage"

    Scenario: The suggestion is to add something new
      Then it has no quote

  Rule: Tips belong to the part they are about

    Scenario: A tip about wording
      Given the marker suggests "j'ai ri beaucoup → j'ai beaucoup ri"
      Then it is listed with that part's suggestions, on every screen that shows them, and marked "Optional"
      And there is no separate Tips section

    Scenario: The same advice isn't given twice
      Then the suggestions don't repeat a tip

    Scenario: Wording the AI gave me is marked later
      Given it becomes a tip instead of a mistake
      Then it is listed under the part that kind of mistake belongs to

    Scenario: A tip whose part isn't known, such as on an older piece
      Then it is listed under vocabulary

    Scenario: Tips are still optional
      Then a tip never has to be corrected before I continue, and the way scores are given doesn't change

  Rule: The screens agree with each other

    Scenario: A topic that didn't pass
      Then it isn't called "Strong" or "Good" beside "Not a pass yet"

    Scenario: I was shown an answer
      Then the corrections say I will try those again before I strengthen my writing

    Scenario: Waiting for the marking
      Then the outline has the same layout as the corrections screen that replaces it

    Scenario: Opening Writing with an unfinished piece
      Then I don't see the start page before the piece opens
