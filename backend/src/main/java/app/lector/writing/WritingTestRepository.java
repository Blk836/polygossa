package app.lector.writing;

import app.lector.common.ApiException;
import app.lector.token.Language;
import app.lector.user.User;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface WritingTestRepository extends JpaRepository<WritingTest, Long> {

    Optional<WritingTest> findFirstByUserIdAndLanguageAndKindAndSubmittedAtIsNullOrderByStartedAtDesc(
            Long userId, Language language, WritingKind kind);

    List<WritingTest> findByUserIdAndLanguageAndKindAndGradeJsonIsNotNullAndFinishedAtIsNullOrderByStartedAtDesc(
            Long userId, Language language, WritingKind kind);

    default List<WritingTest> unfinishedTopics(User user, Language language) {
        return findByUserIdAndLanguageAndKindAndGradeJsonIsNotNullAndFinishedAtIsNullOrderByStartedAtDesc(
                user.getId(), language, WritingKind.TOPIC);
    }

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from WritingTest t where t.id = :id and t.user.id = :userId")
    Optional<WritingTest> lock(@Param("userId") Long userId, @Param("id") Long id);

    default WritingTest ownedForUpdate(User user, Long id) {
        return lock(user.getId(), id).orElseThrow(() -> ApiException.notFound("Writing piece"));
    }

    List<WritingTest> findByUserIdAndLanguageAndKindOrderByStartedAtAscIdAsc(Long userId, Language language,
                                                                            WritingKind kind);

    List<WritingTest> findByUserIdAndLanguageOrderByStartedAtDescIdDesc(Long userId, Language language);

    List<WritingTest> findTop20ByUserIdAndLanguageOrderByStartedAtDescIdDesc(Long userId, Language language);

    List<WritingTest> findTop20ByUserIdAndLanguageAndKindNotAndGradeJsonIsNotNullOrderBySubmittedAtDesc(
            Long userId, Language language, WritingKind kind);

    @Query("select t.submittedAt from WritingTest t where t.user.id = :userId and t.submittedAt >= :since")
    List<Instant> findSubmittedSince(@Param("userId") Long userId, @Param("since") Instant since);

    @Query("select t.audioJson from WritingTest t where t.user.id = :userId and t.audioJson is not null")
    List<String> findAudioByUserId(@Param("userId") Long userId);

    default WritingTest owned(User user, Long id) {
        return findById(id).filter(t -> t.getUser().getId().equals(user.getId()))
                .orElseThrow(() -> ApiException.notFound("Writing piece"));
    }
}
