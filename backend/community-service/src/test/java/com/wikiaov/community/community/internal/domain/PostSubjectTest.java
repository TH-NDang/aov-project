package com.wikiaov.community.community.internal.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Collections;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PostSubjectTest {
    private static final UUID ID = UUID.fromString("0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0");

    @Test
    void aSubjectReadsAndWritesKindAndIdAsAReferenceNamesThem() {
        var subject = PostSubject.parse("Team:" + ID);

        assertThat(subject).isEqualTo(new PostSubject(PostSubject.Kind.TEAM, ID));
        assertThat(subject.key()).isEqualTo("team:" + ID);
    }

    @Test
    void aSubjectOfAnUnknownKindOrWithoutAUuidBreaksTheRules() {
        for (var key : List.of("planet:" + ID, "hero:not-a-uuid", ":" + ID, "hero", "")) {
            assertThatThrownBy(() -> PostSubject.parse(key)).as(key).isInstanceOf(PageRules.InvalidPage.class);
        }
    }

    @Test
    void aListKeepsTheWritersOrderAndNamesEachSubjectOnce() {
        var other = UUID.randomUUID();

        var subjects = PostSubject.list(List.of("hero:" + other, "team:" + ID, "hero:" + other));

        assertThat(subjects).containsExactly(new PostSubject(PostSubject.Kind.HERO, other),
                new PostSubject(PostSubject.Kind.TEAM, ID));
    }

    @Test
    void noListKeepsWhatThePostNames() {
        assertThat(PostSubject.list(null)).isNull();
    }

    @Test
    void aPostNamesAtMostEightSubjects() {
        var nine = Collections.nCopies(PostSubject.MAX + 1, "").stream().map(none -> "hero:" + UUID.randomUUID())
                .toList();

        assertThatThrownBy(() -> PostSubject.list(nine)).isInstanceOf(PageRules.InvalidPage.class);
    }

    @Test
    void onlyEntriesOfTheWikiAreTakenAsGiven() {
        assertThat(PostSubject.Kind.HERO.wiki()).isTrue();
        assertThat(PostSubject.Kind.SPELL.wiki()).isTrue();
        assertThat(PostSubject.Kind.TEAM.wiki()).isFalse();
        assertThat(PostSubject.Kind.PERSON.wiki()).isFalse();
    }
}
