package com.wikiaov.user.internal.profile.application.mapper;

import com.wikiaov.platform.MappingConfiguration;
import com.wikiaov.user.internal.application.response.UserProfile;
import com.wikiaov.user.internal.profile.persistence.entity.Profile;
import org.jspecify.annotations.Nullable;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

/** Maps profile data; the application service resolves the avatar and cover URLs. */
@Mapper(config = MappingConfiguration.class)
public interface UserProfileMapper {
    @Mapping(target = "avatarUrl", source = "avatarUrl")
    @Mapping(target = "coverUrl", source = "coverUrl")
    UserProfile toResponse(Profile profile, @Nullable String avatarUrl, @Nullable String coverUrl);
}
