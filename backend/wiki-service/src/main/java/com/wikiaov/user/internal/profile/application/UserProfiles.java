package com.wikiaov.user.internal.profile.application;

import com.wikiaov.access.Actor;
import com.wikiaov.access.ActorType;
import com.wikiaov.access.AuditEntry;
import com.wikiaov.access.AuditLog;
import com.wikiaov.access.CurrentActor;
import com.wikiaov.media.AvatarUploads;
import com.wikiaov.media.MediaAssetReference;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.PageSlice;
import com.wikiaov.platform.PlatformErrorCode;
import com.wikiaov.user.internal.application.ProfileDefaults;
import com.wikiaov.user.internal.application.UserErrorCode;
import com.wikiaov.user.internal.application.response.ProfileCards;
import com.wikiaov.user.internal.application.response.UserProfile;
import com.wikiaov.user.internal.domain.ProfileInput;
import com.wikiaov.user.internal.profile.application.mapper.UserProfileMapper;
import com.wikiaov.user.internal.profile.persistence.ProfileRepository;
import com.wikiaov.user.internal.profile.persistence.entity.Profile;
import java.sql.SQLException;
import java.time.Clock;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserProfiles {
    private final ProfileRepository profiles;
    private final Clock clock;
    private final CurrentActor currentActor;
    private final AuditLog audit;
    private final AvatarUploads avatars;
    private final UserProfileMapper mapper;
    private final ProfileDefaults defaults;
    private final MediaAssets media;

    public UserProfiles(ProfileRepository profiles, CurrentActor currentActor, AuditLog audit, AvatarUploads avatars,
            Clock clock, UserProfileMapper mapper, ProfileDefaults defaults, MediaAssets media) {
        this.media = media;
        this.profiles = profiles;
        this.clock = clock;
        this.currentActor = currentActor;
        this.audit = audit;
        this.avatars = avatars;
        this.mapper = mapper;
        this.defaults = defaults;
    }

    @Transactional(readOnly = true)
    public UserProfile self() {
        Actor actor = human();
        return profiles.findByIssuerAndSubject(actor.issuer(), actor.subject()).map(this::view).orElseGet(
                () -> new UserProfile(null, actor.displayName() == null ? "" : actor.displayName(), "",
                        defaults.locale(),
                        defaults.timeZone(), "AUTO", null, false, null, null, null, null, 0, null, null));
    }

    @Transactional
    public UserProfile saveSelf(ProfileInput input) {
        Actor actor = human();
        var existing = profiles.findByIssuerAndSubject(actor.issuer(), actor.subject());
        validateAvatar(input, existing.map(Profile::getAvatarAssetId).orElse(null));
        validateCover(input, existing.map(Profile::getCoverAssetId).orElse(null));

        Profile row = existing.map(profile -> update(profile, input))
                .orElseGet(() -> createOwnProfile(actor, input));
        record(actor, row, input.expectedVersion());

        return view(row);
    }

    @PreAuthorize("hasAuthority('user:read')")
    @Transactional(readOnly = true)
    public PageSlice<UserProfile> list(String search, int page, int size) {
        var result = profiles.search(search, PageRequest.of(page, size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.asc("id"))));
        return new PageSlice<>(result.getContent().stream().map(this::view).toList(), page, size,
                result.getTotalElements());
    }

    @PreAuthorize("hasAuthority('user:read')")
    @Transactional(readOnly = true)
    public UserProfile get(UUID id) {
        return view(require(id));
    }

    @PreAuthorize("hasAuthority('user:write')")
    @Transactional
    public UserProfile save(UUID id, ProfileInput input) {
        Actor actor = human();
        var existing = require(id);
        validateAvatar(input, existing.getAvatarAssetId());
        validateCover(input, existing.getCoverAssetId());

        var row = update(existing, input);
        record(actor, row, input.expectedVersion());

        return view(row);
    }

    /** Most cards one request may ask for: a page of posts with its comments. */
    static final int CARDS_LIMIT = 60;

    /**
     * The public cards of the given keys (ADR-039). Anyone may read them; a key names a card only where community-service
     * showed it, on a member page that is not hidden.
     */
    @Transactional(readOnly = true)
    public ProfileCards cards(Collection<UUID> keys) {
        var wanted = new LinkedHashSet<>(keys);
        if (wanted.size() > CARDS_LIMIT) {
            throw new ApiException(UserErrorCode.USER_PROFILE_CARDS_LIMIT,
                    "At most " + CARDS_LIMIT + " profile cards can be read at once.");
        }
        if (wanted.isEmpty()) {
            return new ProfileCards(List.of());
        }

        var rows = profiles.findByPublicKeyIn(wanted);
        var covers = media.findAll(rows.stream().map(Profile::getCoverAssetId).filter(Objects::nonNull).toList());

        return new ProfileCards(rows.stream().map(row -> new ProfileCards.Card(row.getPublicKey(), row.getBiography(),
                row.getAvatarAssetId() == null ? null : avatars.previewUrl(row.getAvatarAssetId()).orElse(null),
                coverUrl(row.getCoverAssetId() == null ? null : covers.get(row.getCoverAssetId())))).toList());
    }

    private Profile createOwnProfile(Actor actor, ProfileInput input) {
        if (input.expectedVersion() != 0) {
            throw conflict();
        }

        try {
            return profiles.saveAndFlush(Profile.create(actor.issuer(), actor.subject(), input, clock.instant()));
        } catch (DataIntegrityViolationException exception) {
            if (exception.getMostSpecificCause() instanceof SQLException sql
                    && "23505".equals(sql.getSQLState())) {
                throw conflict();
            }
            throw exception;
        }
    }

    private Profile update(Profile profile, ProfileInput input) {
        if (profile.getVersion() != input.expectedVersion()) {
            throw conflict();
        }

        profile.update(input, clock.instant());
        try {
            return profiles.saveAndFlush(profile);
        } catch (ObjectOptimisticLockingFailureException exception) {
            throw conflict();
        }
    }

    private Profile require(UUID id) {
        return profiles.findById(id).orElseThrow(
                () -> new ApiException(UserErrorCode.USER_PROFILE_NOT_FOUND, "User profile does not exist."));
    }

    private Actor human() {
        Actor actor = currentActor.require();
        if (actor.type() != ActorType.HUMAN) {
            throw new ApiException(PlatformErrorCode.FORBIDDEN, "A human account is required.");
        }
        return actor;
    }

    private void validateAvatar(ProfileInput input, @Nullable UUID previous) {
        if (input.avatarAssetId() != null && !Objects.equals(previous, input.avatarAssetId())
                && !avatars.canBind(input.avatarAssetId())) {
            throw new ApiException(UserErrorCode.USER_AVATAR_INVALID,
                    "Avatar must be a completed upload owned by the caller.");
        }
    }

    /** A cover must be a skin art the Wiki can show; keeping the saved one needs no check. */
    private void validateCover(ProfileInput input, @Nullable UUID previous) {
        if (input.cover() == null || input.cover().assetId() == null
                || Objects.equals(previous, input.cover().assetId())) {
            return;
        }

        var asset = media.find(input.cover().assetId()).orElse(null);
        if (asset == null || !asset.usable() || asset.semanticType() != MediaSemanticType.HERO_SKIN_ART) {
            throw new ApiException(UserErrorCode.USER_COVER_INVALID, "Cover must be a skin art shown on the Wiki.");
        }
    }

    private UserProfile view(Profile row) {
        String avatarUrl = row.getAvatarAssetId() == null
                ? null
                : avatars.previewUrl(row.getAvatarAssetId()).orElse(null);
        String coverUrl = row.getCoverAssetId() == null
                ? null
                : coverUrl(media.find(row.getCoverAssetId()).orElse(null));
        return mapper.toResponse(row, avatarUrl, coverUrl);
    }

    /** A cover whose picture was retired since it was chosen shows no cover. */
    private static @Nullable String coverUrl(@Nullable MediaAssetReference asset) {
        return asset == null || !asset.usable() ? null : asset.currentVersion().url();
    }

    private void record(Actor actor, Profile row, long before) {
        audit.record(
                new AuditEntry(actor, before == 0 ? "USER_PROFILE_CREATED" : "USER_PROFILE_UPDATED", "USER_PROFILE",
                        row.getId(), null, before, row.getVersion(), null, Map.of()));
    }

    private static ApiException conflict() {
        return new ApiException(UserErrorCode.USER_PROFILE_CONFLICT, "Profile changed; reload before saving again.");
    }
}
