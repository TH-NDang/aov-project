package com.wikiaov.item.internal.change.persistence.entity;

import com.wikiaov.platform.CatalogChanges.Kind;
import com.wikiaov.platform.CatalogChanges.Summary;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;

@Entity
@Getter
@Setter
@Table(schema = "item", name = "item_patch_change_set")
public class ItemPatchChange {
    @Id
    private UUID id;
    private UUID ownerId;
    private UUID rulesetId;
    /** The patch the change came with; absent for a removal older than the first patch on record (ADR-083). */
    private @Nullable UUID patchVariantId;
    private UUID fromRevisionId;
    private UUID toRevisionId;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private List<Kind> kinds;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private List<Summary> translations;
    private String sourceUrl;
    private Instant recordedAt;
    private String recordedByIssuer;
    private String recordedBySubject;
}
