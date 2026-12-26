Feature: A pull request's checks finish sooner
  A green run took about 6 minutes, but a pull request took 20 to 45 whenever a known flaky end-to-end test failed,
  because someone had to notice, re-run the shard and wait again. Each of the 6 end-to-end shards also spent half its
  time installing packages and building the same backend and frontend before its first test.

  Scenario: A known flaky test that passes on its second try doesn't turn the run red
    Given a test on the known-flaky list fails on GitHub
    When it passes on its retry
    Then its shard passes and the report marks the test as flaky

  Scenario: A test that isn't on the list and needs a retry still turns the run red
    Given a test that isn't on the known-flaky list fails on GitHub
    When it passes on its retry
    Then its shard fails, naming the test and saying it is a new flake to fix or add to the list

  Scenario: A test that fails twice turns the run red, listed or not
    Given an end-to-end test fails on GitHub
    When it fails on its retry too
    Then its shard fails as before

  Scenario: Tests aren't retried on this PC
    When the end-to-end tests run locally
    Then a failing test fails straight away, without a retry

  Scenario: The frontend and backend are built once per run
    Given a change that needs the end-to-end checks
    When the run starts
    Then one job builds the frontend and the end-to-end backend
    And every end-to-end shard starts its servers from that build, without building either again

  Scenario: A build that fails stops the end-to-end shards
    Given the frontend or the end-to-end backend doesn't build
    Then no end-to-end shard runs and the run is red

  Scenario: The end-to-end tests are spread over more machines
    When the end-to-end checks run
    Then they run as 10 shards of 3 workers each

  Scenario: Installed packages are reused until the lockfile changes
    Given a run on the same Node version and package lockfile as an earlier one
    Then each job reuses the earlier installed packages instead of running npm ci
    And a change to the lockfile installs them afresh

  Scenario: The two flakiest tests are removed
    Given "turning the page drops the old page's waiting words" and "with reduced motion the outline doesn't pulse"
      each failed three times in full runs
    Then both tests are deleted, at the product manager's decision, and leave the known-flaky list
