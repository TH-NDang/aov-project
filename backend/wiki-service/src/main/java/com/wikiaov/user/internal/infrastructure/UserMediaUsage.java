package com.wikiaov.user.internal.infrastructure;

import com.wikiaov.media.MediaUsage;
import com.wikiaov.media.MediaUsageProvider;
import com.wikiaov.media.MediaUsageScope;
import com.wikiaov.user.internal.profile.persistence.ProfileRepository;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/** Profiles use their avatar and, since ADR-042, a skin art as the cover of their card. */
@Component
class UserMediaUsage implements MediaUsageProvider {
    private final ProfileRepository profiles;

    UserMediaUsage(ProfileRepository profiles) {
        this.profiles = profiles;
    }

    @Override
    public List<MediaUsage> findUsages(UUID assetId) {
        return Stream.concat(profiles.avatarOwners(assetId).stream().map(owner -> usage(owner, "AVATAR")),
                profiles.coverOwners(assetId).stream().map(owner -> usage(owner, "COVER"))).toList();
    }

    @Override
    public Map<UUID, List<MediaUsage>> findAllUsages() {
        Map<UUID, List<MediaUsage>> usages = new HashMap<>();
        for (var avatar : profiles.avatars()) {
            usages.computeIfAbsent(avatar.getAssetId(), ignored -> new ArrayList<>())
                    .add(usage(avatar.getOwnerId(), "AVATAR"));
        }
        for (var cover : profiles.covers()) {
            usages.computeIfAbsent(cover.getAssetId(), ignored -> new ArrayList<>())
                    .add(usage(cover.getOwnerId(), "COVER"));
        }

        return usages;
    }

    private static MediaUsage usage(UUID owner, String role) {
        return new MediaUsage("USER", "USER_PROFILE", owner, null, role, MediaUsageScope.CURRENT);
    }
}
