package com.wikiaov.user.internal.profile.persistence.entity;

import com.wikiaov.user.internal.domain.ProfileInput;
import com.wikiaov.user.internal.domain.ProfileKey;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Persistable;

@Entity
@Table(name = "profile", schema = "user_profile")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Profile implements Persistable<UUID> {
    @Id
    private UUID id;
    @Column(nullable = false, updatable = false, columnDefinition = "text")
    private String issuer;
    @Column(nullable = false, updatable = false, columnDefinition = "text")
    private String subject;
    @Column(name = "public_key", nullable = false, updatable = false)
    private UUID publicKey;
    @Column(name = "display_name", nullable = false, length = 80)
    private String displayName;
    @Column(nullable = false, length = 1000)
    private String biography;
    @Column(nullable = false, length = 35)
    private String locale;
    @Column(name = "time_zone", nullable = false, length = 64)
    private String timeZone;

    @Column(name = "date_format", nullable = false, length = 8)
    private String dateFormat = "AUTO";

    @Column(length = 3)
    private @Nullable String currency;
    @Column(name = "auto_translate", nullable = false)
    private boolean autoTranslate;
    @Column(name = "avatar_asset_id")
    private @Nullable UUID avatarAssetId;
    @Column(name = "cover_asset_id")
    private @Nullable UUID coverAssetId;
    @Version
    @Column(nullable = false)
    private long version = 1;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
    @Transient
    private boolean newEntity = true;

    public static Profile create(String issuer, String subject, ProfileInput input, Instant now) {
        Profile profile = new Profile();
        profile.id = UUID.randomUUID();
        profile.issuer = issuer;
        profile.subject = subject;
        profile.publicKey = ProfileKey.of(issuer, subject);
        profile.createdAt = now;
        profile.update(input, now);
        return profile;
    }

    public void update(ProfileInput input, Instant now) {
        displayName = input.displayName();
        biography = input.biography();
        locale = input.locale();
        timeZone = input.timeZone();
        // A client that does not know these preferences leaves them as they were.
        if (input.dateFormat() != null) {
            dateFormat = input.dateFormat();
        }
        if (input.currency() != null) {
            currency = input.currency();
        }
        if (input.autoTranslate() != null) {
            autoTranslate = input.autoTranslate();
        }
        avatarAssetId = input.avatarAssetId();
        if (input.cover() != null) {
            coverAssetId = input.cover().assetId();
        }
        // Every accepted save must dirty the entity, even when a test clock is fixed.
        updatedAt = updatedAt != null && !now.isAfter(updatedAt) ? updatedAt.plusNanos(1000) : now;
    }

    @Override
    public boolean isNew() {
        return newEntity;
    }

    @PostLoad
    @PostPersist
    private void markPersisted() {
        newEntity = false;
    }
}
