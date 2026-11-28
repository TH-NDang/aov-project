package com.wikiaov.community.community.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class MemberProfileKeyTest {

    @Test
    void theKeyIsTheOneWikiServiceDerivesFromTheSameIssuerAndSubject() {
        // The same pairs are pinned in wiki-service's ProfileKeyTest; a drift would leave member pages without cards.
        assertThat(MemberProfileKey.of("https://identity.example\nf4b1c7e2-0a6d-4c3b-9e58-2d7a1b9c3e40"))
                .isEqualTo(UUID.fromString("88b1bed7-f73a-84b1-bd67-aaaaa87c7024"));
        assertThat(MemberProfileKey.of("https://auth.athahub.com/realms/aov\nTrần Minh Khoa"))
                .isEqualTo(UUID.fromString("32015dea-651b-8308-a996-ff6c90ceabf8"));
    }
}
