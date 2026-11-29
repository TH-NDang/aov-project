package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageViews.FollowState;
import com.wikiaov.community.community.internal.application.PageViews.FollowedEntity;
import com.wikiaov.community.community.internal.domain.FollowKind;
import com.wikiaov.community.community.internal.pages.application.PageAccess;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.persistence.EntityFollow;
import com.wikiaov.community.community.internal.social.persistence.EntityFollowRepository;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.tournament.CompetitionFollowTargets;
import com.wikiaov.community.tournament.CompetitionPeople;
import java.util.Collection;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Follows of what has no page to follow (spec 04, follows): a published competition, a team or a player of the
 * registry, or a person by the page that names them. Following twice changes nothing. A follow of a team, player or
 * person becomes a follow of its page once that page is published.
 */
@Service
@Transactional
public class EntityFollows {
    private final EntityFollowRepository follows;
    private final CompetitionFollowTargets targets;
    private final CompetitionPeople people;

    public EntityFollows(EntityFollowRepository follows, CompetitionFollowTargets targets, CompetitionPeople people) {
        this.follows = follows;
        this.targets = targets;
        this.people = people;
    }

    /** Follows the target, or stops following it, and answers the new count. */
    public FollowState follow(FollowKind kind, UUID id, boolean following) {
        var actor = CommunityActor.require();
        require(kind, id);

        if (following) {
            follows.follow(UUID.randomUUID(), kind.name(), id, actor.key());
        } else {
            follows.unfollow(kind, id, actor.key());
        }

        return new FollowState(following, follows.countByKindAndEntityId(kind, id));
    }

    /** How many accounts follow the target; {@code personal} also says whether the reader does. */
    @Transactional(readOnly = true)
    public FollowState state(FollowKind kind, UUID id, boolean personal) {
        var reader = personal ? CommunityActor.require() : null;
        require(kind, id);

        Boolean following = reader == null ? null : follows.existsByKindAndEntityIdAndActor(kind, id, reader.key());
        return new FollowState(following, follows.countByKindAndEntityId(kind, id));
    }

    /**
     * What the reader follows without a page, the latest first, each with its name and picture; one no longer on show
     * keeps its place with no name.
     */
    @Transactional(readOnly = true)
    public PageSlice<FollowedEntity> mine(int page, int size) {
        var actor = CommunityActor.require();

        var rows = follows.findByActorOrderByCreatedAtDescIdAsc(actor.key(), PageProfiles.paging(page, size));
        var byKind = rows.stream().collect(Collectors.groupingBy(EntityFollow::getKind,
                () -> new EnumMap<>(FollowKind.class), Collectors.mapping(EntityFollow::getEntityId,
                        Collectors.toList())));
        var named = new EnumMap<FollowKind, Map<UUID, Named>>(FollowKind.class);
        byKind.forEach((kind, ids) -> named.put(kind, describe(kind, ids)));

        return PageSlice.from(rows.map(row -> {
            var target = named.getOrDefault(row.getKind(), Map.of()).get(row.getEntityId());
            return new FollowedEntity(row.getKind().path(), row.getEntityId(), target == null ? null : target.name(),
                    target == null ? null : target.imageUrl(), target == null ? null : target.code(),
                    row.getCreatedAt());
        }));
    }

    private void require(FollowKind kind, UUID id) {
        if (!describe(kind, List.of(id)).containsKey(id)) {
            throw PageAccess.missing();
        }
    }

    private record Named(
            String name,
            String imageUrl,
            String code
    ) {
    }

    private Map<UUID, Named> describe(FollowKind kind, Collection<UUID> ids) {
        if (kind == FollowKind.PERSON) {
            return people.read(ids, true).values().stream().collect(Collectors.toMap(CompetitionPeople.Person::id,
                    person -> new Named(person.name(), person.avatarUrl(), person.code())));
        }
        return targets.read(CompetitionFollowTargets.Kind.valueOf(kind.name()), ids).values().stream()
                .collect(Collectors.toMap(CompetitionFollowTargets.Target::id,
                        target -> new Named(target.name(), target.imageUrl(), null)));
    }
}
