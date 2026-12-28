package app.lector.admin;

import app.lector.ai.AiJob;
import app.lector.ai.AiJobUsageRepository;
import app.lector.ai.AiSpending;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminAi {

    public record Row(String job, boolean system, long calls, long failures, long tokensIn, long tokensOut,
                      LookupPrices.Price price, double cost) {}

    public record Today(LocalDate day, long systemTokens, long ceiling) {}

    public record Report(int days, Today today, List<Row> jobs, Row total) {}

    private final AiJobUsageRepository usage;
    private final AiSpending spending;
    private final LookupPrices prices;

    public AdminAi(AiJobUsageRepository usage, AiSpending spending, LookupPrices prices) {
        this.usage = usage;
        this.spending = spending;
        this.prices = prices;
    }

    @Transactional(readOnly = true)
    public Report report(int days) {
        LocalDate today = spending.today();
        List<Row> jobs = usage.since(today.minusDays(days - 1L)).stream()
                .map(this::row)
                .sorted(Comparator.comparingDouble(Row::cost).reversed().thenComparing(Row::job))
                .toList();
        Row total = new Row(null, false, jobs.stream().mapToLong(Row::calls).sum(),
                jobs.stream().mapToLong(Row::failures).sum(), jobs.stream().mapToLong(Row::tokensIn).sum(),
                jobs.stream().mapToLong(Row::tokensOut).sum(), null, jobs.stream().mapToDouble(Row::cost).sum());
        return new Report(days, new Today(today, spending.systemTokensToday(), spending.systemDailyTokens()),
                jobs, total);
    }

    private Row row(AiJobUsageRepository.Sums s) {
        AiJob job = AiJob.valueOf(s.getJob());
        LookupPrices.Price price = prices.price(job);
        return new Row(s.getJob(), job.system(), s.getCalls(), s.getFailures(), s.getTokensIn(), s.getTokensOut(),
                price, price.cost(s.getTokensIn(), s.getTokensOut()));
    }
}
