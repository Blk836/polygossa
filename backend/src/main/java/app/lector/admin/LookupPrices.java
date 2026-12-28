package app.lector.admin;

import app.lector.ai.AiJob;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "app.lookup-prices")
public record LookupPrices(
        @DefaultValue("0.4") double aiInputPerMillionTokens,
        @DefaultValue("1.6") double aiOutputPerMillionTokens,
        @DefaultValue("2") double notWordsInputPerMillionTokens,
        @DefaultValue("8") double notWordsOutputPerMillionTokens,
        @DefaultValue("2") double writingInputPerMillionTokens,
        @DefaultValue("8") double writingOutputPerMillionTokens,
        @DefaultValue("0.15") double otherInputPerMillionTokens,
        @DefaultValue("0.6") double otherOutputPerMillionTokens) {

    public record Price(double input, double output) {

        double cost(long tokensIn, long tokensOut) {
            return (tokensIn * input + tokensOut * output) / 1_000_000;
        }
    }

    Price price(AiJob job) {
        return switch (job) {
            case WORD_MEANING -> new Price(aiInputPerMillionTokens, aiOutputPerMillionTokens);
            case NOT_WORDS -> new Price(notWordsInputPerMillionTokens, notWordsOutputPerMillionTokens);
            case WRITING_GRADE, WRITING_CHECK, WRITING_SUGGEST ->
                    new Price(writingInputPerMillionTokens, writingOutputPerMillionTokens);
            default -> new Price(otherInputPerMillionTokens, otherOutputPerMillionTokens);
        };
    }

    double cost(AiJob job, long tokensIn, long tokensOut) {
        return price(job).cost(tokensIn, tokensOut);
    }
}
