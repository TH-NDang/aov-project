package com.wikiaov.hero.internal.change.persistence.entity;

import com.wikiaov.platform.AssignedIdentifierEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * The developer's reason for a change set in one locale, as the official patch notes give it. Editors may correct it;
 * the version starts at 1, so 0 stays free for a locale without a reason.
 */
@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@IdClass(HeroPatchChangeReason.Key.class)
@Table(schema = "hero", name = "hero_patch_change_reason")
public class HeroPatchChangeReason extends AssignedIdentifierEntity<HeroPatchChangeReason.Key> {
    @Id
    private UUID changeSetId;
    @Id
    private String locale;
    private String reason;
    @Version
    private long version;
    private Instant updatedAt;
    private String updatedByIssuer;
    private String updatedBySubject;

    public static HeroPatchChangeReason write(UUID changeSetId, String locale, String reason, Instant at,
            String issuer, String subject) {
        var value = new HeroPatchChangeReason();
        value.changeSetId = changeSetId;
        value.locale = locale;
        value.version = 1;
        value.rewrite(reason, at, issuer, subject);
        return value;
    }

    public void rewrite(String reason, Instant at, String issuer, String subject) {
        this.reason = reason;
        this.updatedAt = at;
        this.updatedByIssuer = issuer;
        this.updatedBySubject = subject;
    }

    @Override
    @Transient
    public Key getId() {
        return new Key(changeSetId, locale);
    }

    @NoArgsConstructor
    @AllArgsConstructor
    @EqualsAndHashCode
    public static class Key implements Serializable {
        public UUID changeSetId;
        public String locale;
    }
}
