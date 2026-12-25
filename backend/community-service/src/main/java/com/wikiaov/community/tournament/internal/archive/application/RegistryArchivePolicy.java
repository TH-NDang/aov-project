package com.wikiaov.community.tournament.internal.archive.application;

import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.tournament.CompetitionReferences;
import com.wikiaov.community.tournament.internal.application.TournamentErrorCode;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.Action;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.Impact;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.State;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.Usage;
import com.wikiaov.community.tournament.internal.archive.domain.DependentKind;
import com.wikiaov.community.tournament.internal.archive.domain.RegistryDependencies;
import com.wikiaov.community.tournament.internal.archive.domain.RegistryKind;
import com.wikiaov.community.tournament.internal.archive.persistence.RegistryUsages;
import com.wikiaov.community.tournament.internal.archive.persistence.RegistryWriteGuard;
import com.wikiaov.community.tournament.internal.archive.persistence.VersionedRecord;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class RegistryArchivePolicy {
    /** What a publication holds: it never changes, so it names a merged profile until it is published again. */
    private static final Set<DependentKind> PUBLISHED = EnumSet.of(DependentKind.PUBLICATION_HISTORY,
            DependentKind.PUBLIC_GAME);

    private final RegistryWriteGuard writes;
    private final RegistryUsages usages;
    private final List<CompetitionReferences> additional;

    public RegistryArchivePolicy(RegistryWriteGuard writes, RegistryUsages usages,
            List<CompetitionReferences> additional) {
        this.writes = writes;
        this.usages = usages;
        this.additional = additional;
    }

    public void lockWrites() {
        writes.acquire();
    }

    public Impact impact(RegistryKind kind, VersionedRecord row) {
        var references = new ArrayList<>(
                usages.usages(kind.name(), row.getId()).stream().filter(usage -> usage.count() > 0)
                        .map(usage -> usage(DependentKind.valueOf(usage.type()), usage.count(), kind,
                                row.getId()))
                        .toList());
        long extra = additional.stream().mapToLong(provider -> provider.identityReferences(kind.subject(), row.getId()))
                .sum();
        if (extra > 0) {
            references.add(usage(DependentKind.COMPETITION_PAGE, extra, kind, row.getId()));
        }
        return new Impact(row.getId(), row.getVersion(), row.getDeletedAt(),
                row.getDeletedAt() == null && references.isEmpty(), references);
    }

    /**
     * Moves a profile merged into another to the trash. Published games, their history and published plans may still
     * name it; everything else that does keeps it out.
     */
    public void trashMerged(RegistryKind kind, VersionedRecord row, String actor) {
        requireActive(row);
        var references = new ArrayList<>(usages.usages(kind.name(), row.getId()).stream()
                .filter(usage -> usage.count() > 0 && !PUBLISHED.contains(DependentKind.valueOf(usage.type())))
                .map(usage -> usage(DependentKind.valueOf(usage.type()), usage.count(), kind, row.getId())).toList());
        long extra = additional.stream()
                .mapToLong(provider -> provider.editorialIdentityReferences(kind.subject(), row.getId())).sum();
        if (extra > 0) {
            references.add(usage(DependentKind.COMPETITION_PAGE, extra, kind, row.getId()));
        }
        if (!references.isEmpty()) {
            throw new ApiException(TournamentErrorCode.TOURNAMENT_RECORD_IN_USE,
                    "This record is still used by editorial data.", Map.of("usages", references));
        }

        row.delete(actor);
    }

    public void mutate(RegistryKind kind, VersionedRecord row, Object content, Long version, Action action,
            String actor) {
        TournamentErrors.version(row.getVersion(), version);
        if (action == Action.DELETE) {
            requireActive(row);
            var impact = impact(kind, row);
            if (!impact.canDelete()) {
                throw new ApiException(TournamentErrorCode.TOURNAMENT_RECORD_IN_USE,
                        "This record is still used by editorial data or immutable published history.",
                        Map.of("usages", impact.usages()));
            }
            row.delete(actor);
        } else {
            var missing = unavailableParents(content);
            if (!missing.isEmpty()) {
                throw new ApiException(TournamentErrorCode.TOURNAMENT_RESTORE_BLOCKED,
                        "Restore the required parent records before restoring this record.", Map.of("usages", missing));
            }
            if (row.getDeletedAt() != null) {
                row.restore(actor);
            }
        }
    }

    public void validateParents(Object content) {
        var missing = unavailableParents(content);
        if (!missing.isEmpty()) {
            throw new ApiException(TournamentErrorCode.TOURNAMENT_RECORD_DELETED,
                    "Choose existing active parent records before saving.", Map.of("usages", missing));
        }
    }

    public static void requireActive(VersionedRecord row) {
        if (row.getDeletedAt() != null) {
            throw new ApiException(TournamentErrorCode.TOURNAMENT_RECORD_DELETED,
                    "This record is in the trash. Restore it before editing.");
        }
    }

    public static State state(VersionedRecord row) {
        return new State(row.getId(), row.getVersion(), row.getDeletedAt());
    }

    private List<Usage> unavailableParents(Object content) {
        return RegistryDependencies.of(content).stream()
                .filter(parent -> usages.activeParents(parent.kind().name(), parent.id()) == 0)
                .map(parent -> new Usage(parent.kind().name(), 1, parentPath(parent.kind(), parent.id()))).toList();
    }

    private static Usage usage(DependentKind type, long count, RegistryKind kind, UUID id) {
        return new Usage(type.name(), count, usagePath(type, kind, id));
    }

    private static String usagePath(DependentKind type, RegistryKind kind, UUID id) {
        if (type == DependentKind.ROSTER_MEMBERSHIP && kind == RegistryKind.TEAM) {
            return "/tournaments?tab=teams&roster=" + id;
        }
        if (type == DependentKind.ROSTER_MEMBERSHIP && kind == RegistryKind.PLAYER) {
            return "/tournaments?tab=players&player=" + id;
        }
        if (type == DependentKind.SERIES && kind == RegistryKind.TOURNAMENT) {
            return "/tournaments?tournament=" + id;
        }
        if (type == DependentKind.GAME && kind == RegistryKind.SERIES) {
            return "/tournaments?series=" + id;
        }
        if (type == DependentKind.TOURNAMENT_PART) {
            return "/tournaments/" + id;
        }
        return "/tournaments";
    }

    private static String parentPath(RegistryKind kind, UUID id) {
        return switch (kind) {
            case TEAM -> "/tournaments?tab=teams&team=" + id;
            case PLAYER -> "/tournaments?tab=players&player=" + id;
            case TOURNAMENT -> "/tournaments?tournament=" + id;
            case SERIES -> "/tournaments?series=" + id;
            default -> "/tournaments";
        };
    }
}
