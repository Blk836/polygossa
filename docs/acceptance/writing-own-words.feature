Feature: Revising my own words, and suggestions that point at the right place
  Found by correcting a real piece on 2026-12-29. Supersedes "no suggestion quotes a mistake" in
  writing-suggestions-early.feature for grammar: my mistakes are already marked red, so quoting one gives nothing away.

  Rule: A revision starts from the text I ended up with

    Scenario: The AI accepted my own wording
      Given I fixed "j'ai allé" with "j'ai été" and the correction was "je suis allé"
      When I revise my writing
      Then the box starts with "j'ai été", and my other mistakes corrected

    Scenario: Every fix matches the correction
      Then the box starts from the teacher's corrected text, as before

    Scenario: A mistake can't be found in my text
      Then the box starts from the teacher's corrected text, so no mistake comes back

    Scenario: I already started or handed in a revision
      Then the box continues from that

    Scenario: My accepted wording is marked again
      Given I left "j'ai été" in my revision
      When the AI marks it as a mistake after all
      Then it becomes an optional tip, not a mistake

    Scenario: Suggestions after the corrections
      Then they are about the text with my own wording

  Rule: Grammar suggestions quote the mistake they are about

    Scenario: While I am correcting
      Given "une petit restaurant" is one of my mistakes
      When a grammar suggestion is about gender agreement
      Then it can quote "une petit restaurant"
      And it still never gives a correct answer I haven't found

    Scenario: After I corrected everything
      Then a grammar suggestion can still quote the mistake as I wrote it

    Scenario: The other parts
      Then vocabulary, coherence and task suggestions still don't quote a mistake I haven't fixed

  Rule: The explanation of my last fix is on screen

    Scenario: The next box opens after a fix
      Then the box and the explanation under the text are both fully visible, when the screen has room for both

    Scenario: The screen has no room for both
      Then the box is fully visible
