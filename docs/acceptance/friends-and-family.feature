Feature: A French reader for friends and family
  The app was built to be sold; it is now run from the owner's PC for friends and family learning French. Everything
  that sold it, gated it or served other languages goes. Signing up stays open, email and password only.

  Rule: No marketing

    Scenario: The home address goes to the app, not a sales page
      Given I am signed out
      When I open "/"
      Then I am sent to the sign-in page
      And there is no hero, showreel, pricing or FAQ anywhere

    Scenario: Signed in, the home address opens my home page
      Given I am signed in
      When I open "/"
      Then I land on my home page

    Scenario: Sign-up is still open
      Given I am signed out
      When I open "/signup" and create an account with an email and password
      Then I am signed in and asked nothing about plans or pricing

    Scenario: No legal pages
      When I open "/terms" or "/privacy"
      Then the page is not found
      And sign-up and sign-in link to neither

  Rule: No plans, upgrades or limits for people

    Scenario: Everything is open to everyone
      Given a newly signed-up account
      Then Review, audio sync, AI features and writing all work
      And no page or popup says "Upgrade", "Pro", "plan" or "subscription"

    Scenario: No cap on imports or saved words
      Given I have imported 50 texts and saved 1,000 words
      When I import another text and save another word
      Then both succeed

    Scenario: No per-person daily AI cap
      Given I have used AI features 30 times today
      When I ask for another AI explanation
      Then I get it

    Scenario: No rate limits on looking up words or importing
      When I look up 200 words in a minute, or import 70 texts in an hour
      Then none is refused for going too fast

    Scenario: Settings has no Subscription page
      When I open Settings
      Then there is no Subscription section
      And "/settings/subscription" is not found

    Scenario: The daily goal can be reviews for everyone
      Given I am not connected to Anki
      When I set my daily goal to reviews
      Then it stays reviews

  Rule: One shared safety cap on AI spending stays

    Scenario: Everyone's AI use together has a daily ceiling
      Given all accounts together have made 1,000 AI requests today
      When anyone asks for another
      Then they see "Today's AI allowance for everyone is used up; it resets at midnight UTC"
      And the rest of the app (reading, saving words, Review) keeps working

    Scenario: Background AI jobs keep their own daily ceiling, raised
      Given background jobs have used 2,000,000 tokens today
      Then no background job calls the AI again until tomorrow

    Scenario: Transcription keeps a ceiling, raised
      Given transcriptions have cost $50 in total
      When a video would need transcribing
      Then it is not transcribed, and the import says the transcription budget is used up

  Rule: French only

    Scenario: New accounts learn French without being asked
      When I sign up
      Then my target language is French
      And onboarding doesn't ask which language I'm learning

    Scenario: No language switch anywhere
      Then the top bar has no language picker
      And Settings has no "Learning" language choice

    Scenario: The starter content is French
      Given a new database
      When the app starts
      Then the sample texts are French only

    Scenario: Explore and the library show French
      Then Explore, the library and playlists list only French content

    Scenario: Old content in other languages is hidden, not deleted
      Given an account has a Spanish text from before
      Then it doesn't appear in any list
      And it stays in the database

  Rule: No classes, no forum, no data export or account deletion

    Scenario: Classes are gone
      Then the navigation has no "Classes"
      And "/classes" is not found

    Scenario: The forum is gone
      Then the navigation has no "Forum" or community discussion
      And "/forum" is not found

    Scenario: Settings › Privacy is gone
      When I open Settings
      Then there is no "Download my data" or "Delete account"
      And "/settings/privacy" is not found

    Scenario: No more Google sign-in or AWS
      Then sign-in offers only email and password
      And the repository has no AWS infrastructure code or deploy tooling

  Rule: What stays

    Scenario: The learning tools are untouched
      Then reading, word lookups, vocabulary, Review, Anki, playlists, writing, the vocabulary map, progress and
        skill levels work as before
      And Explore still shows recommended shelves
      And the admin page still shows users and AI costs
