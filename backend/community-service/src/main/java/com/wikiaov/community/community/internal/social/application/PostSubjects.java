package com.wikiaov.community.community.internal.social.application;

import com.wikiaov.community.community.internal.application.PageChecks;
import com.wikiaov.community.community.internal.application.PageViews.PageCard;
import com.wikiaov.community.community.internal.domain.PageContent;
import com.wikiaov.community.community.internal.domain.PostSubject;
import com.wikiaov.community.community.internal.domain.PostSubject.Kind;
import com.wikiaov.community.community.internal.domain.PostSubject.Origin;
import com.wikiaov.community.community.internal.pages.application.PageProfiles;
import com.wikiaov.community.community.internal.social.persistence.PostSubjectRecord;
import com.wikiaov.community.community.internal.social.persistence.PostSubjectRepository;
import com.wikiaov.community.tournament.CompetitionFollowTargets;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;

/**
 * What posts are about (spec 04, post subjects, ADR-058). A subject of the registry or a page must be on show when a
 * post first names it; one that later leaves the show keeps its row, and readers no longer find it. Wiki entries are
 * taken as given, since the Wiki keeps its own database. Runs within the caller's transaction.
 */
@Component
public class PostSubjects {
    private final PostSubjectRepository subjects;
    private final CompetitionFollowTargets targets;
    private final PageProfiles profiles;

    public PostSubjects(PostSubjectRepository subjects, CompetitionFollowTargets targets, PageProfiles profiles) {
        this.subjects = subjects;
        this.targets = targets;
        this.profiles = profiles;
    }

    /**
     * Makes {@code wanted} the post's subjects in that order. A subject the post already names keeps who chose it;
     * the others are recorded as chosen by {@code origin}.
     */
    public void replace(UUID postId, List<PostSubject> wanted, Origin origin) {
        var stored = subjects.findByPostIdOrderByPositionAsc(postId).stream()
                .collect(Collectors.toMap(PostSubjectRecord::subject, Function.identity()));
        requireOnShow(wanted.stream().filter(subject -> !stored.containsKey(subject)).toList());

        var kept = new HashSet<PostSubject>();
        for (int place = 0; place < wanted.size(); place++) {
            var subject = wanted.get(place);
            var row = stored.get(subject);
            if (row == null) {
                subjects.save(PostSubjectRecord.of(postId, subject, origin, place));
            } else {
                row.moveTo(place);
                kept.add(subject);
            }
        }
        stored.values().stream().filter(row -> !kept.contains(row.subject())).forEach(subjects::delete);
    }

    /** Each post's subjects in its order, as {@code kind:id}; a post that names none is left out. */
    public Map<UUID, List<String>> keysOf(Collection<UUID> postIds) {
        if (postIds.isEmpty()) {
            return Map.of();
        }

        var keys = new HashMap<UUID, List<String>>();
        for (var row : subjects.findByPostIdInOrderByPostIdAscPositionAsc(postIds)) {
            keys.computeIfAbsent(row.getPostId(), post -> new ArrayList<>()).add(row.subject().key());
        }
        return keys;
    }

    /**
     * The published page that speaks for the subject, whose own posts are not among what others write about it: a
     * circuit's, an organization's or a person's page is the subject itself, a team or a player has the page standing
     * for it. Null for the other kinds.
     */
    public @Nullable UUID page(PostSubject subject) {
        return switch (subject.kind()) {
            case CIRCUIT, ORGANIZATION, PERSON -> subject.id();
            case TEAM -> profiles.standingFor(PageContent.Kind.TEAM, subject.id());
            case PLAYER -> profiles.standingFor(PageContent.Kind.PLAYER, subject.id());
            default -> null;
        };
    }

    private void requireOnShow(List<PostSubject> named) {
        var byKind = named.stream().filter(subject -> !subject.kind().wiki()).collect(Collectors.groupingBy(
                PostSubject::kind, Collectors.mapping(PostSubject::id, Collectors.toSet())));
        byKind.forEach((kind, ids) -> {
            if (!onShow(kind, ids).containsAll(ids)) {
                throw PageChecks.invalid("A subject is not on show.");
            }
        });
    }

    /** The ids among {@code ids} that readers can open as the kind says. */
    private Collection<UUID> onShow(Kind kind, Collection<UUID> ids) {
        return switch (kind) {
            case COMPETITION, TEAM, PLAYER -> targets.read(CompetitionFollowTargets.Kind.valueOf(kind.name()), ids)
                    .keySet();
            case CIRCUIT, ORGANIZATION, PERSON -> profiles.cards(ids).values().stream()
                    .filter(card -> card.kind() == PageContent.Kind.valueOf(kind.name())).map(PageCard::id).toList();
            default -> ids;
        };
    }
}
