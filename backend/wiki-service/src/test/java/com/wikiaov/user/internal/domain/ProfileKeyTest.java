package com.wikiaov.user.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class ProfileKeyTest {

    @Test
    void theKeyIsTheOneCommunityServiceAndMigrationV093DeriveFromTheSameAccount() {
        // The same pair is pinned in community-service's MemberProfileKeyTest and was checked against the SQL of V093.
        assertThat(ProfileKey.of("https://identity.example", "f4b1c7e2-0a6d-4c3b-9e58-2d7a1b9c3e40"))
                .isEqualTo(UUID.fromString("88b1bed7-f73a-84b1-bd67-aaaaa87c7024"));
        assertThat(ProfileKey.of("https://auth.athahub.com/realms/aov", "Trần Minh Khoa"))
                .isEqualTo(UUID.fromString("32015dea-651b-8308-a996-ff6c90ceabf8"));
    }

    @Test
    void theKeyIsAVersionEightUuid() {
        UUID key = ProfileKey.of("https://identity.example", "someone");

        assertThat(key.version()).isEqualTo(8);
        assertThat(key.variant()).isEqualTo(2);
    }
}
