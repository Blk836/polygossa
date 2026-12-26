Feature: Marking a revision agrees with what I was told before
  Each revision was marked from scratch, so wording the AI had given as the right answer came back as a mistake, and
  errors it had overlooked looked like new ones of mine. The correction step also let misspelled fixes through.

  Rule: The AI marks a revision knowing the version before it

    Scenario: The history goes with the revision
      Given my piece was marked and I hand in a revision
      Then the AI gets my last version and every correction it has given on this piece
      And it is told to stay consistent with them, in its corrections and its scores

    Scenario: A first try has no history
      When I hand in a new piece
      Then it is marked as before

  Rule: Wording the AI gave me is never marked as a mistake

    Scenario: Its own answer comes back as a mistake
      Given a correction told me to write "Il fait très chaud."
      When my revision is marked and "Il fait très chaud." is corrected to "Le temps est très chaud."
      Then it is listed under Tips, not under mistakes

    Scenario: It holds over several revisions
      Given the wording came from any earlier marking of this piece
      Then it is still protected

    Scenario: I changed the wording it gave me
      Given I turned "très chaud" into "tres chaud"
      Then that is an ordinary mistake

    Scenario: The same short words somewhere else
      Given the marked words also appear outside the wording it gave me
      Then the mistake stays a mistake

  Rule: A mistake it overlooked before says so

    Scenario: Missed last time
      Given a mistake is in words I haven't changed since my last version, and it wasn't marked then
      When I click it
      Then it says "Missed last time"

    Scenario: A mistake I was told about and left in
      Then it is an ordinary mistake

    Scenario: A mistake in words I added or changed
      Then it is an ordinary mistake

  Rule: A misspelled fix isn't accepted

    Scenario: A wrong or missing letter
      Given the answer has "nourritures" and I type "norritures"
      When the AI accepts my fix
      Then it still isn't fixed, and the hint asks me to check the spelling of "norritures" without giving the answer

    Scenario: A missing accent
      Given the answer is "la majorité du temps" and I type "la majorite du temps"
      Then it isn't fixed, and the hint asks me to check the accents on "majorite"

    Scenario: Another right wording still counts
      Given the answer is "j'ai mangé" and the AI accepts "je mange"
      Then it is fixed
