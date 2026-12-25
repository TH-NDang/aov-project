package com.wikiaov.item.internal.oldicon.persistence.entity;

import com.wikiaov.platform.AssignedIdentifierEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * An icon an item had before the one in play (ADR-085). It is editorial data beside the item's versions: adding or
 * removing one takes effect at once.
 */
@Entity
@Table(schema = "item", name = "item_old_icon")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ItemOldIcon extends AssignedIdentifierEntity<UUID> {
    @Id
    private UUID id;

    @Column(nullable = false, updatable = false)
    private UUID itemId;

    @Column(nullable = false, updatable = false)
    private UUID assetId;

    @Column(nullable = false, updatable = false)
    private Instant addedAt;

    @Column(nullable = false, updatable = false, columnDefinition = "text")
    private String addedByIssuer;

    @Column(nullable = false, updatable = false, columnDefinition = "text")
    private String addedBySubject;

    public static ItemOldIcon of(UUID itemId, UUID assetId, String issuer, String subject, Instant now) {
        var icon = new ItemOldIcon();
        icon.id = UUID.randomUUID();
        icon.itemId = itemId;
        icon.assetId = assetId;
        icon.addedAt = now;
        icon.addedByIssuer = issuer;
        icon.addedBySubject = subject;
        return icon;
    }
}
