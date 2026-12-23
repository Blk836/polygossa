Feature: Italian is removed from the app
  Italian is no longer a language to learn or a native language for meanings. Unlike Japanese, Chinese and Korean
  (paused, data kept), Italian is removed completely, including what is stored in it. Locally that is 1 Italian text,
  no Italian words and no learner or native speaker of Italian. This supersedes the Italian scenarios in
  learning-languages.feature and apostrophe-words.feature.

  Scenario Outline: Language pickers no longer offer Italian
    When I open <picker>
    Then it offers English, Spanish, French, German and Portuguese, in that order

    Examples:
      | picker                                         |
      | the top-bar language switcher                  |
      | onboarding's "which language are you learning" |

  Scenario: Italian is not a native language
    When I choose my native language
    Then Italian is not offered

  Scenario: Italian content can't come in
    When I import a text, a book or a video in Italian, or send "it" as a language to the API
    Then it is refused as an unsupported language

  Scenario: Stored Italian is deleted
    Given Italian texts, playlists, saved words, reading progress and word counts exist
    When the app starts after the release
    Then they are gone, and nothing else is touched
    And the app starts normally

  Scenario: A learner whose language was Italian
    Given a learner's target language was Italian
    When they open the app after the release
    Then they are asked which language to learn, as a new learner is

  Scenario: A learner whose native language was Italian
    Given a learner's native language was Italian
    When they open the app after the release
    Then their native language is English, and they can change it

  Scenario: Nothing on the site mentions Italian
    When I read the landing page, the mascot's lines, the writing accent buttons and the help
    Then Italian is not mentioned
