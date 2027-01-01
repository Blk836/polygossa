Feature: Time spent writing is tracked and shown
  Agreed on 2027-01-01. Until now a piece only kept when it was started and handed in, and the dashboard counted
  pieces, not minutes. Writing time is counted like reading time: only while the editor is open, visible and in use.
  It shows on the result, in past writing and on the Progress dashboard. It doesn't count towards the daily goal or
  the streak, which stay as they are.

  Rule: Only active time in the editor counts

    Scenario: I write for a while
      Given I open a new piece and type in it for 6 minutes
      When I hand it in
      Then the piece has 6 minutes of writing time

    Scenario: I stop typing
      Given I type for 3 minutes, then leave the editor open without typing for 10 minutes
      Then only the 3 minutes count, plus at most the 2 minutes before the editor counts me as idle

    Scenario: I switch to another tab
      Given I type for 4 minutes, switch to another tab for 5 minutes, then come back and type for 2 minutes
      Then 6 minutes count

    Scenario: I come back to a draft later
      Given I wrote a draft for 5 minutes yesterday and left without handing it in
      When I open it today, write for 7 minutes and hand it in
      Then the piece has 12 minutes, not the day between

    Scenario: Revising after marking
      Given my piece was marked with 8 minutes of writing
      When I spend 3 minutes fixing mistakes and revising
      Then the piece has 11 minutes

    Scenario: The page claims more time than has passed
      When a check-in claims more seconds than have passed since the last one
      Then only the time that has passed counts, and never more than 5 minutes for one check-in

    Scenario: A check-in fails
      Given the connection drops for a minute while I write
      Then I can keep writing and hand in as usual, and the time from the failed check-in is lost rather than shown as an error

    Scenario: Pieces written before tracking began
      Given a piece I handed in before today
      Then it shows no writing time, rather than "0 min"

  Rule: I see how long I wrote

    Scenario: The result after handing in
      Given I wrote 212 words in 14 minutes
      When I see the result
      Then it says "212 words in 14 min"

    Scenario: Under a minute
      Given I wrote for 40 seconds
      Then the result says "under 1 min"

    Scenario: Past writing
      Then each piece that has writing time shows it in its details, such as "14 min"
      And pieces without any show nothing for it

  Rule: The Progress dashboard shows writing minutes

    Scenario: Writing in the period card
      Given I wrote for 20 minutes this week and 5 minutes last week
      When I open Progress with "Last week" picked
      Then a "Writing" tile shows "20 min" and its change on the week before, the way the other tiles do

    Scenario: Writing on the "Today" period
      When I pick "Today"
      Then the Writing tile shows today's minutes

    Scenario: No writing yet
      Given I have never written with tracking on
      Then the Writing tile shows "0 min"

    Scenario: All time
      Then the all-time line at the bottom includes my total writing time, such as "1 h 5 min writing"

    Scenario: The same time reads the same everywhere
      Given I wrote for 95 seconds in all
      Then the result, past writing, the Writing tile and the all-time line all say "2 min"

    Scenario: Writing minutes don't change the goal or the streak
      Given I wrote for 10 minutes today and did nothing else
      Then my goal and streak are exactly as they would be today without the minutes: handing in a piece still counts
      as it does now
