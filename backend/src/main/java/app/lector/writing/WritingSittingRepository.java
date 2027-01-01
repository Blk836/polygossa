package app.lector.writing;

import app.lector.common.ApiException;
import app.lector.user.User;
import java.time.Instant;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WritingSittingRepository extends JpaRepository<WritingSitting, Long> {

    record Time(Instant startedAt, long seconds) {}

    @Query("select new app.lector.writing.WritingSittingRepository$Time(s.startedAt, s.seconds) from WritingSitting s "
            + "where s.user.id = :userId and s.startedAt >= :since and s.seconds > 0")
    List<Time> findSince(@Param("userId") Long userId, @Param("since") Instant since);

    @Query("select coalesce(sum(s.seconds), 0) from WritingSitting s where s.user.id = :userId")
    long totalSeconds(@Param("userId") Long userId);

    default WritingSitting owned(User user, Long id) {
        return findById(id).filter(s -> s.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> ApiException.notFound("Writing sitting"));
    }
}
