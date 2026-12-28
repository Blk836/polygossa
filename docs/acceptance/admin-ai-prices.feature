Feature: The admin page prices each AI job at the model it uses
  Every job but the not-words check was priced as gpt-4o-mini, so writing (gpt-4.1) looked about 13 times cheaper than
  it is and word meanings (gpt-4.1-mini) under half their cost.

  Scenario Outline: A job's cost follows its model
    Given 1,000,000 tokens in and 1,000,000 out were recorded for <job>
    Then the AI tab shows its price as <price> and its cost as <cost>

    Examples:
      | job                                                 | price         | cost   |
      | marking writing, checking fixes, suggestions        | $2 / $8       | $10.00 |
      | the not-words check                                 | $2 / $8       | $10.00 |
      | word meanings                                       | $0.4 / $1.6   | $2.00  |
      | any other job                                       | $0.15 / $0.6  | $0.75  |

  Scenario: The total adds the jobs up
    Then the total is the sum of the jobs' costs, each at its own price

  Scenario: Past days are priced right too
    Given calls recorded before this change
    Then they are shown at the corrected prices, since only tokens are stored

  Scenario: The Translations tab
    Then word lookups are priced as word meanings

  Scenario: Every writing job has a name
    Then the fix checks and suggestions are named, not shown as WRITING_CHECK or WRITING_SUGGEST
