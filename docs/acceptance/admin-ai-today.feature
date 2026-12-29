Feature: The admin AI tab can show today's cost alone
  "Today" is the current UTC day: usage is stored as one total per UTC day, the same day the AI allowance resets on.

  Scenario: Choosing Today
    Given AI calls were recorded today and on earlier days
    When an admin opens the AI tab and chooses "Today"
    Then each job's calls, failures, tokens and cost count today only
    And the total is today's cost

  Scenario: Nothing spent yet today
    Given AI calls were recorded yesterday but none today
    When the admin chooses "Today"
    Then the tab says "No AI calls in this period."

  Scenario: A new day starts at midnight UTC
    Given a call recorded just before midnight UTC
    When midnight UTC passes
    Then "Today" no longer counts it

  Scenario: The other periods stay as they are
    When the admin opens the AI tab
    Then 30 days is still selected by default
    And the other periods work as before

  Scenario: The Translations tab is unchanged
    When the admin opens the Translations tab
    Then its period choices have no "Today"
