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

  Scenario: My account no longer keeps a honey jar choice
    When something still asks the server to save a honey jar choice
    Then nothing is saved, and my account doesn't report a honey jar choice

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

  # --- Reading level, recalibrated for base words ---
  # A language's words have fewer base words than forms, so the vocabulary each level needs is lower. Until now:
  # A1 50, A2 1,200, B1 2,500, B2 5,000, C1 9,000, C2 15,000 forms.

  Scenario Outline: The vocabulary a reading level needs, in base words
    Given I know <base words> French base words and have finished no texts
    Then my French reading level is <level>

    Examples:
      | base words | level |
      | 49         | none  |
      | 50         | A1    |
      | 999        | A1    |
      | 1,000      | A2    |
      | 2,000      | B1    |
      | 3,500      | B2    |
      | 6,000      | C1    |
      | 10,000     | C2    |

  Scenario: Many forms of few base words don't raise the level
    Given I know 1,200 French forms that are forms of 900 base words
    Then my French reading level is A1

  Scenario: Confidence is high from 2,000 base words
    Given I know 2,000 French base words and have finished no texts
    Then my French reading level is B1 with high confidence

  Scenario: Chinese and Japanese keep their thresholds
    Given Chinese words have no inflected forms, so their forms and base words are the same
    And I know 400 Chinese words
    Then my Chinese reading level is A2, as before

  Scenario: Listening is capped by base words too
    Given I know 999 French base words and finished 3 B2 videos
    Then my French listening level is A2, one above my vocabulary's A1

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

  # --- Words learned in a period ---

  Scenario: Words learned counts new base words
    Given I knew "parle" (base word "parler") before last week
    And last week I marked "parlons" (base word "parler") and "sifflotons" (base word "siffloter") known
    When I open Progress and look at "Words learned" for last week
    Then it says 1

  Scenario: Two forms of a new base word learned in the period count once
    Given last week I marked "allons" and "allez", both with the base word "aller", known for the first time
    Then "Words learned" for last week counts "aller" once

  Scenario: The comparison with the period before counts base words too
    Given the week before last I marked "allons" and "allez" (base word "aller") known
    Then "Words learned" for that week is 1, and last week's change is measured against 1

  Scenario: Marking a new form of a known word still keeps my streak
    Given today I only marked "parlez" known, a form of "parler" which I already knew
    Then today counts as a day practised and my streak continues

  Scenario: The activity calendar still counts every word I worked on
    Given today I saved 2 words and marked "parlez" known
    Then the calendar's tooltip for today says "3 words"

  # --- What stays as it is ---

  Scenario: Nothing in my vocabulary changes
    When this change is installed
    Then every word I have saved keeps its status, and my Words page lists the same words
