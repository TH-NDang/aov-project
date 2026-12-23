package com.wikiaov.hero.internal.authoring.persistence;

import com.wikiaov.hero.internal.authoring.persistence.entity.HeroRevision;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.function.BinaryOperator;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;

/** What is published of every hero, for lists that read all heroes at once. */
public interface PublishedHeroRepository extends Repository<HeroRevision, UUID> {
    /** One published revision of a hero, with the sections it is made of. */
    interface Published {
        UUID getHeroId();

        String getCode();

        UUID getRevisionId();

        long getPublicationSequence();

        Instant getPublishedAt();

        UUID getProfileRevisionId();

        UUID getSkillsRevisionId();

        UUID getSkinsRevisionId();
    }

    @Query("""
            select r.heroId as heroId, h.code as code, r.id as revisionId,
            r.publicationSequence as publicationSequence, r.publishedAt as publishedAt,
            r.profileRevisionId as profileRevisionId, r.skillsRevisionId as skillsRevisionId,
            r.skinsRevisionId as skinsRevisionId
            from HeroRevision r, HeroIdentity h
            where h.id = r.heroId and r.state = com.wikiaov.platform.RevisionState.PUBLISHED
            """)
    List<Published> published();

    /** The newest published revision of every hero, whatever its ruleset, by hero code. */
    default List<Published> newest() {
        var later = Comparator.comparing(Published::getPublishedAt)
                .thenComparingLong(Published::getPublicationSequence);
        return published().stream()
                .collect(Collectors.toMap(Published::getHeroId, Function.identity(), BinaryOperator.maxBy(later)))
                .values().stream().sorted(Comparator.comparing(Published::getCode)).toList();
    }
}
