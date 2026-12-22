Feature: Known words are counted as base words, everywhere
  Two "known words" numbers (11,030 forms on Progress, 8,871 base words in the top bar) confused the learner reading
  them. Base words are the honest measure: knowing "mange", "mangé" and "manger" is one word learned. So the base-word
  number becomes the only known-words number, and the "Honey jar" setting goes, since there is nothing left to choose.
  This supersedes the honey jar, dashboard, teacher and growth-chart scenarios of base-words-known.feature; how a form
  gets its base word is unchanged.

  Background:
    Given I am reading French
    And I know "parle", "parlons" and "parlé", each with the base word "parler"
    And I know "beau", "belle" and "beaux", each with the base word "beau"
    So I know 6 forms and 2 base words

  # --- The honey jar ---

  Scenario: The honey jar shows base words
    Then the top bar shows "2 known"
    And its tooltip and accessible name are "2 known words"

  Scenario: The honey jar shows base words even if I had chosen all forms before
    Given before this change I had chosen "All forms" for the honey jar
    Then the top bar shows "2 known"

  Scenario: Settings no longer has a honey jar choice
    When I open Settings
    Then there is no "Honey jar" section

  Scenario: The old setting is no longer accepted
    When something still asks the server to save a honey jar choice
    Then the request is refused as unknown, and nothing changes

  Scenario: A new form of a word I know doesn't raise the jar, and Polly doesn't fly
    When I mark "parlez" known after its popup showed "from parler"
    Then the top bar still shows "2 known"
    And Polly doesn't fly to the jar

  Scenario: A form of a new base word raises the jar by one, and Polly flies
    When I mark "sifflotons" known after its popup showed "from siffloter"
    Then Polly flies to the jar
    And the top bar shows "3 known"

  Scenario: Turning the page raises the jar by the new base words only
    Given the page has the unclicked words "parlent" (base word "parler") and "maison" (no base word known)
    When I turn the page and both become known
    Then the top bar shows "3 known"

  Scenario: A milestone already celebrated is not celebrated again
    Given I was shown the 100-words milestone when the jar counted all forms
    And I now know 60 base words
    When I reach 100 base words
    Then the 100-words milestone is not shown again

  Scenario: Reaching a milestone in base words is celebrated
    Given I have never been shown the 1,000-words milestone
    When I reach 1,000 base words
    Then the 1,000-words milestone is shown

  # --- Progress page ---

  Scenario: The known-words card shows one number
    When I open Progress
    Then the "Known French words" card shows 2
    And it doesn't mention forms or "base words"

  Scenario: The milestone bar counts base words
    Given I know 8,871 French base words
    When I open Progress
    Then the card says "1,129 more to reach 10,000"

  Scenario: The all-time line shows one known-words number
    Given I also know 3 Spanish base words
    When I open Progress
    Then the all-time line says "5 known words" and "across 2 languages"
    And it doesn't mention "base words"

  Scenario: The growth chart counts base words
    Given I knew "parle" on Monday, and marked "parlons" known on Tuesday and "sifflotons" (base word "siffloter") on Wednesday
    When I open Progress and look at the growth chart
    Then Tuesday's value is the same as Monday's
    And Wednesday's is one higher

  Scenario: A base word counts from the day its first form became known
    Given I marked "parlons" known last week and "parle" today, both with the base word "parler"
    Then the growth chart counts "parler" from last week

  Scenario: The chart ends on the number in the card
    When I open Progress
    Then the growth chart's last value equals the known-words card's number

  Scenario: My reading level's evidence counts base words
    Given I know 1,300 French base words
    When I open Progress and look at my French reading level
    Then its evidence says "1,300 known words"

  # --- Teachers ---

  Scenario: A teacher sees one known-words number per student
    Given I teach a class whose student knows 6 French forms and 2 French base words
    When I open the class's progress
    Then the student's row shows 2 known words, with no separate base-words column
    And the class's average known words is based on base words

  # --- Words imported from LingQ ---

  Scenario: A finished LingQ import says why the total can be lower than LingQ's
    When an import from LingQ finishes
    Then it says known words are counted here as base words, so "mange" and "mangé" count once, and the total can be
      lower than LingQ's

  Scenario: A Readlang import doesn't show the LingQ note
    When an import from Readlang finishes
    Then it doesn't show the LingQ note

  Scenario: A failed LingQ import doesn't show the note
    When an import from LingQ fails
    Then it shows the error and not the note

  # --- What stays as it is ---

  Scenario: Words learned in a period still counts the words I marked
    When I open Progress and look at "Words learned" for last week
    Then it counts each word I marked known or learned, as today

  Scenario: My reading level is worked out as before
    Given my French reading level is B1 today
    When this change is installed
    Then my French reading level is still B1

  Scenario: Nothing in my vocabulary changes
    When this change is installed
    Then every word I have saved keeps its status, and my Words page lists the same words
