Feature: Everyday use never reaches the daily AI limit
  The limit of 30 AI calls a day stopped a learner halfway through correcting one piece of writing, since each typed
  fix can use a call. It exists only to stop runaway use. This supersedes the 30 in ai-grading.feature.

  Scenario: The limit is 1,000 calls a person a day
    Given AI_DAILY_LIMIT isn't set
    Then a person can make 1,000 AI calls in a day before being told the allowance is used up

  Scenario: The limit can still be set
    Given AI_DAILY_LIMIT is set
    Then that number is the limit
