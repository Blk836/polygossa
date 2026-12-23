Feature: A French word and its elided forms are one word
  "écriture", "l'écriture" and "d'écriture" were three separate words, so marking one left the others blue or
  another colour. A word that starts with an elided article, preposition or conjunction now belongs to the word after
  the apostrophe. Pronouns that change a verb's meaning (m', t', s') and the c' of "c'est" are not split off. Set
  phrases whose meaning isn't their parts' stay words of their own. Measured on the developer's account (13,650 French
  words): 1,586 elided forms, 109 word families whose forms disagree, and 212 blue elided words in already-read texts
  whose base word is saved.

  Background:
    Given I am reading French

  # --- Which forms belong to a base word ---

  Scenario Outline: An elided article, preposition or conjunction links to the word after it
    Given I saved "<base>" as Learning
    When I open a text containing "<form>"
    Then "<form>" shows as one word, coloured Learning like "<base>"

    Examples:
      | form       | base     |
      | l'écriture | écriture |
      | d'écriture | écriture |
      | L'Écriture | écriture |
      | d’eau      | eau      |
      | j'aime     | aime     |
      | n'aime     | aime     |
      | qu'elle    | elle     |
      | jusqu'ici  | ici      |
      | lorsqu'il  | il       |
      | puisqu'on  | on       |
      | quoiqu'il  | il       |

  Scenario Outline: Pronouns that change a verb's meaning stay their own word
    Given I saved "attendais" as Known and "m'attendais" as Learning with the meaning "expected"
    When I open a text containing "<form>"
    Then "<form>" keeps its own colour and meaning, not those of "attendais"

    Examples:
      | form         |
      | m'attendais  |
      | t'attendais  |
      | s'attendait  |

  Scenario: "c'est" is not linked to "est"
    Given I saved "est" with the meaning "East"
    When I click "c'est"
    Then the popup is about "c'est", not "est", and doesn't say "East"

  Scenario Outline: Set phrases stay words of their own
    Given I saved "<base>" with the meaning "<base meaning>"
    When I click "<phrase>"
    Then the popup is about "<phrase>", and saving it saves "<phrase>"

    Examples:
      | phrase      | base     | base meaning |
      | d'accord    | accord   | agreement    |
      | d'abord     | abord    | approach     |
      | d'ailleurs  | ailleurs | elsewhere    |
      | d'habitude  | habitude | habit        |
      | d'ici       | ici      | here         |
      | d'après     | après    | after        |
      | d'autant    | autant   | as much      |
      | d'avance    | avance   | advance      |
      | l'on        | on       | we           |
      | n'importe   | importe  | matters      |
      | qu'est-ce   | est-ce   | is it        |
      | jusqu'à     | à        | to           |

  Scenario Outline: Words whose apostrophe isn't an elision stay whole
    When I open a text containing "<word>"
    Then "<word>" is one word of its own, linked to nothing

    Examples:
      | word        |
      | aujourd'hui |
      | quelqu'un   |
      | presqu'île  |
      | y'a         |
      | let's       |
      | mcdonald's  |

  Scenario: An elided form of a set phrase links to the set phrase
    Given I saved "aujourd'hui" as Known
    When I open a text containing "qu'aujourd'hui"
    Then "qu'aujourd'hui" is coloured Known like "aujourd'hui"

  Scenario: Other languages are unchanged
    Given English "l'amour is French for love" and German "gibt's"
    Then their words are coloured and saved exactly as before

  # --- Reading and saving ---

  Scenario: Clicking an elided form looks up and saves the base word
    Given "écriture" is not saved
    When I click "d'écriture" in "Un atelier d'écriture."
    Then the popup's word is "écriture"
    And the meaning in context is still worked out from "d'écriture" in its sentence
    And marking it Learning saves "écriture", and every elided form of it turns Learning

  Scenario: Changing an elided form's status changes the base word
    Given I saved "écriture" as Learning
    When I mark "l'écriture" Known
    Then "écriture", "l'écriture" and "d'écriture" are all Known

  Scenario: Turning the page marks the base word known
    Given "écriture" is not saved and "d'écriture" is on the page
    When I turn the page and its unclicked words become Known
    Then "écriture" is Known

  Scenario: A text's word counts count the forms as one word
    Given a text containing "écriture", "l'écriture" and "d'écriture", and none of them is saved
    Then its card counts them as one new word

  Scenario: My saved phrases still highlight
    Given I saved the phrase "le pouvoir d'achat"
    When I open a text containing "le pouvoir d'achat"
    Then the phrase is highlighted as before

  Scenario: Searching my words finds the base word
    Given I saved "écriture"
    When I search my words for "d'écriture"
    Then "écriture" is found

  Scenario: Texts imported before the change link too
    Given a French text imported before the change containing "d'écriture"
    And I saved "écriture" as Learning
    When I open it
    Then "d'écriture" is coloured Learning
    And the text's word counts and level are recalculated
    And its audio or video highlight and my reading position are unchanged

  # --- Merging words saved before the change ---

  Scenario: Elided forms saved before the change merge into the base word
    Given I saved "l'écriture" as Learning and "d'écriture" as Known, and "écriture" is not saved
    When the app starts after the release
    Then I have one saved word "écriture", and no "l'écriture" or "d'écriture"
    And the merge runs once: starting the app again changes nothing

  Scenario Outline: When the forms disagree, Learning wins, then Known, and Ignored only if every form is Ignored
    Given my saved forms are <forms>
    When they merge
    Then "écriture" is <status>

    Examples:
      | forms                                                          | status   |
      | "écriture" Known, "l'écriture" Learning                         | Learning |
      | "écriture" Learning, "d'écriture" Known                         | Learning |
      | "l'écriture" Learning, "d'écriture" Known                       | Learning |
      | "écriture" Known, "l'écriture" Ignored                          | Known    |
      | "écriture" Ignored, "d'écriture" Known                          | Known    |
      | "l'écriture" Ignored, "d'écriture" Ignored                      | Ignored  |

  Scenario: Nothing I wrote is lost in a merge
    Given "écriture" has no meaning, and "l'écriture" has the meaning "the writing" and a note
    When they merge
    Then "écriture" has the meaning "the writing" and the note
    And when "écriture" already has its own meaning, it keeps it

  Scenario: Review history follows the winning status
    Given "écriture" is Known and "l'écriture" is Learning with reviews due tomorrow
    When they merge
    Then "écriture" is Learning and due tomorrow

  Scenario: Anki cards move to the base word
    Given "l'écriture" has an Anki card and "écriture" has none
    When they merge
    Then the Anki card belongs to "écriture" and the next sync updates that card
    And when both had an Anki card, "écriture" keeps its own and the other card is left in Anki untouched

  Scenario: Forms that stay their own word are not merged
    Given I saved "m'attendais", "c'est", "d'accord" and "aujourd'hui"
    When the app starts after the release
    Then they are still saved, unchanged

  Scenario: My known-word count counts each word once
    Given "écriture", "l'écriture" and "d'écriture" were all Known
    When they merge
    Then they count as one known word
