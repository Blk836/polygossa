Feature: Claude Code refuses the commands that can't be undone
  Several Claude sessions share this repository and the user's main folder. A wrong edit can be reverted, but
  discarded uncommitted work, a force-pushed branch or a leaked key cannot. So these are refused by the tool's
  deny rules in .claude/settings.json, whatever the session's permission mode, rather than left to CLAUDE.md prose.

  Background:
    Given a Claude Code session started in the repository, in any permission mode

  Scenario Outline: commands that throw away uncommitted work are refused
    When the session tries to run "<command>"
    Then Claude Code refuses it without running it

    Examples:
      | command                               |
      | git reset --hard HEAD                 |
      | git checkout -- frontend/app/page.tsx |
      | git restore frontend/app/page.tsx     |
      | git clean -fd                         |
      | git stash drop stash@{0}              |
      | git stash clear                       |
      | git worktree remove --force x         |

  Scenario Outline: force-pushing is refused
    When the session tries to run "<command>"
    Then Claude Code refuses it without running it

    Examples:
      | command                          |
      | git push --force origin main     |
      | git push -f origin main          |
      | git push origin main --force     |
      | git push --force-with-lease      |

  Scenario: the dev OpenAI key file can't be read
    When the session tries to read .idea/runConfigurations/Backend.xml
    Then Claude Code refuses it

  Scenario: a local env file can't be read
    When the session tries to read .env, .env.local or frontend/.env.local
    Then Claude Code refuses it

  Scenario: the deny rules can't be loosened by the session itself
    When the session tries to edit .claude/settings.json
    Then Claude Code refuses it, and only the user changes the rules

  Scenario: everyday git work still runs
    When the session runs "git status", "git switch -c x", "git merge origin/main" or "git push -u origin x"
    Then each runs as before

  Scenario: the settings file stays valid
    Given .claude/settings.json is changed
    When the tools tests run
    Then they fail if the file isn't valid JSON or a deny rule isn't written as Tool(pattern)
