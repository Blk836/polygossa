package app.lector.ai;

import java.time.LocalDate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface AiUsageRepository extends JpaRepository<AiUsage, Long> {

    @Query("select coalesce(sum(u.calls), 0) from AiUsage u where u.day = :day")
    long callsOn(@Param("day") LocalDate day);

    @Modifying
    @Transactional
    @Query("update AiUsage u set u.calls = u.calls + 1 where u.userId = :userId and u.day = :day")
    int increment(@Param("userId") Long userId, @Param("day") LocalDate day);
}
