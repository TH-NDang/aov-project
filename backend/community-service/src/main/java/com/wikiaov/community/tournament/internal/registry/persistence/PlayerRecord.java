package com.wikiaov.community.tournament.internal.registry.persistence;

import com.wikiaov.community.tournament.internal.archive.persistence.VersionedRecord;

import com.wikiaov.community.tournament.internal.domain.TournamentContent.Player;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(schema = "tournament", name = "player")
public class PlayerRecord extends VersionedRecord {
    private String code;
    private String name;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Player content;
    /** The profile this one was merged into; null for a profile that was never merged or was taken out of the trash. */
    private UUID mergedInto;

    protected PlayerRecord() {
    }

    public PlayerRecord(UUID id, Player content, String actor) {
        super(id, actor);
        setContent(content, actor);
    }

    public Player getContent() {
        return content;
    }

    public void setContent(Player content, String actor) {
        this.content = content;
        this.code = content.code();
        this.name = content.nickname();
        touch(actor);
    }

    public void setMergedInto(UUID kept) {
        this.mergedInto = kept;
    }

    @Override
    public void restore(String actor) {
        this.mergedInto = null;
        super.restore(actor);
    }
}
