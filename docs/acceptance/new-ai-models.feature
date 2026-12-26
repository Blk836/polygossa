Feature: The app works with OpenAI's current models
  GPT-4.1, GPT-4.1 mini and GPT-4o mini are switched off on 2027-01-14. Their replacements refuse the request the app
  sends now, and may think before answering, which uses part of the answer's length limit.

  Rule: The request suits the model

    Scenario: A model that can think
      Given writing is marked by "gpt-6-luna"
      When a piece is marked
      Then the request asks for medium thinking, leaves room for it and sends no temperature

    Scenario: Jobs that need a fast, short answer
      Given the general model is "gpt-6-luna"
      When a word is looked up
      Then the request asks for no thinking, and its length limit is unchanged

    Scenario: The models used today
      Then their requests are exactly as before

    Scenario: Thinking takes longer than an ordinary answer
      Given the model answers after the ordinary time limit
      When a piece is marked by a model that can think
      Then the marking still arrives

  Rule: Models are compared on real pieces before one is chosen

    Scenario: The comparison
      Given I have finished pieces, one of them with a revision
      When I run the comparison with my key
      Then my latest two pieces and latest revision are marked twice by each model
      And a report shows each marking's scores, mistakes, time and cost, and the averages for each model
      And nothing in the app's data changes

    Scenario: It never spends more than the limit
      Given the markings so far cost 50 cents
      Then no more are asked for, and the report says it stopped early

    Scenario: A model fails
      Then the report shows the error and the other models are still compared

    Scenario: No key
      Then it says how to give one, and asks nothing
