package com.wikiaov.community.tournament.internal.formats.persistence;

import com.wikiaov.community.tournament.internal.formats.domain.FormatStage;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Persistable;

/** A shared format: the stage rules tournaments copy and remember (spec 04, shared formats). */
@Entity
@Table(schema = "tournament", name = "format_template")
public class FormatTemplateRecord implements Persistable<UUID> {
    @Id
    private UUID id;
    @Version
    private long version;
    private String name;
    private @Nullable String note;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private List<FormatStage> stages = new ArrayList<>();
    private Instant createdAt;
    private Instant updatedAt;
    private String editedBy;
    private @Nullable String editedByName;
    @Transient
    private boolean stored;

    protected FormatTemplateRecord() {
    }

    public static FormatTemplateRecord create(Content content, Edit edit) {
        var record = new FormatTemplateRecord();
        record.id = UUID.randomUUID();
        record.createdAt = edit.at();
        record.change(content, edit);
        return record;
    }

    public void change(Content content, Edit edit) {
        name = content.name();
        note = content.note();
        stages = new ArrayList<>(content.stages());
        updatedAt = edit.at();
        editedBy = edit.actorKey();
        editedByName = edit.actorName();
    }

    @Override
    public UUID getId() {
        return id;
    }

    @Override
    public boolean isNew() {
        return !stored;
    }

    @PostPersist
    @PostLoad
    void markStored() {
        stored = true;
    }

    public long getVersion() {
        return version;
    }

    public String getName() {
        return name;
    }

    public @Nullable String getNote() {
        return note;
    }

    public List<FormatStage> getStages() {
        return List.copyOf(stages);
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public @Nullable String getEditedByName() {
        return editedByName;
    }

    /** What a format holds. */
    public record Content(
            String name,
            @Nullable String note,
            List<FormatStage> stages
    ) {
    }

    /** Who changed a format and when. */
    public record Edit(
            String actorKey,
            @Nullable String actorName,
            Instant at
    ) {
    }
}
