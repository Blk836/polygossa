package app.lector.ai;

public enum AiJob {
    DEFINITION(false, 600, 0),
    EXAMPLE(false, 200, 0),
    TRANSLATION(false, 200, 1),
    WRITING_FEEDBACK(false, 600, 2),
    WRITING_GRADE(false, 1500, 2, "medium", 6000),
    WRITING_CHECK(false, 400, 0.5, "low", 2000),
    WRITING_SUGGEST(false, 1500, 0, "low", 2000),
    WORD_MEANING(false, 200, 0),
    CONTENT_REVIEW(false, 150, 0),
    TOPIC_TAGS(true, 400, 0),
    TRANSCRIPT_TIDY(true, 300, 0.5),
    PERSON_NAMES(true, 150, 0.05),
    NOT_WORDS(true, 100, 0.5);

    private final boolean system;
    private final int baseTokens;
    private final double tokensPerCharacter;
    private final String thinking;
    private final int thinkingTokens;

    AiJob(boolean system, int baseTokens, double tokensPerCharacter) {
        this(system, baseTokens, tokensPerCharacter, "none", 0);
    }

    AiJob(boolean system, int baseTokens, double tokensPerCharacter, String thinking, int thinkingTokens) {
        this.system = system;
        this.baseTokens = baseTokens;
        this.tokensPerCharacter = tokensPerCharacter;
        this.thinking = thinking;
        this.thinkingTokens = thinkingTokens;
    }

    public boolean system() {
        return system;
    }

    public String thinking() {
        return thinking;
    }

    public int thinkingTokens() {
        return thinkingTokens;
    }

    public int maxTokens(String input) {
        return baseTokens + (int) (tokensPerCharacter * input.length());
    }
}
