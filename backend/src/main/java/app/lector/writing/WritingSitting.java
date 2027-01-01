package app.lector.writing;

import app.lector.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "writing_sittings")
public class WritingSitting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "writing_test_id")
    private WritingTest piece;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private Instant startedAt;

    @Column(nullable = false)
    private Instant lastActiveAt;

    private long seconds;

    protected WritingSitting() {}

    WritingSitting(WritingTest piece, Instant now) {
        this.piece = piece;
        this.user = piece.getUser();
        this.startedAt = now;
        this.lastActiveAt = now;
    }

    public Long getId() { return id; }
    public WritingTest getPiece() { return piece; }
    public User getUser() { return user; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getLastActiveAt() { return lastActiveAt; }
    public long getSeconds() { return seconds; }

    void credit(long added, Instant now) {
        seconds += added;
        lastActiveAt = now;
    }
}
