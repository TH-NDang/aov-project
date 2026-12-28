package com.wikiaov.community.tournament.internal.registry.application;

import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.application.TournamentViews;
import com.wikiaov.community.tournament.internal.application.TournamentViews.View;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.Action;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.Impact;
import com.wikiaov.community.tournament.internal.archive.application.RecordLifecycleViews.State;
import com.wikiaov.community.tournament.internal.archive.application.RegistryArchivePolicy;
import com.wikiaov.community.tournament.internal.archive.domain.RecordState;
import com.wikiaov.community.tournament.internal.archive.domain.RegistryKind;
import com.wikiaov.community.tournament.internal.domain.ReferenceLabels;
import com.wikiaov.community.tournament.internal.domain.SourceUrls;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Division;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.FormerLogo;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.Team;
import com.wikiaov.community.tournament.internal.media.application.CompetitionMedia;
import com.wikiaov.community.tournament.internal.registry.persistence.TeamRecord;
import com.wikiaov.community.tournament.internal.registry.persistence.TeamRepository;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

/** Runs inside the transaction of the facade that calls it. */
@Service
public class TeamRegistry {
    public static final int MAX_FORMER_LOGOS = 12;

    private static final Pattern PARTIAL_DATE = Pattern.compile("\\d{4}(-\\d{2}(-\\d{2})?)?");

    private final RegistryArchivePolicy archives;
    private final CompetitionMedia media;
    private final TeamRepository repository;

    public TeamRegistry(TeamRepository repository, RegistryArchivePolicy archives, CompetitionMedia media) {
        this.archives = archives;
        this.media = media;
        this.repository = repository;
    }

    public PageSlice<View<Team>> list(String q, RecordState state, Pageable page) {
        var unsorted = PageRequest.of(page.getPageNumber(), page.getPageSize());
        return PageSlice.from(repository.search(ReferenceLabels.literalSearch(q), state.name(), unsorted)
                .map(row -> TournamentViews.view(row, row.getContent())));
    }

    public View<Team> get(UUID id) {
        var row = repository.findById(id).orElseThrow(TournamentErrors::missing);
        return TournamentViews.view(row, row.getContent());
    }

    public View<Team> create(Team content, String actor) {
        archives.lockWrites();
        validate(content);
        media.requireAvailable(content.logoUrl());
        media.requireAvailable(content.logoDarkUrl());
        content.formerLogos().forEach(logo -> media.requireAvailable(logo.url()));

        var row = repository.saveAndFlush(new TeamRecord(UUID.randomUUID(), content, actor));
        return TournamentViews.view(row, row.getContent());
    }

    public View<Team> update(UUID id, Long version, Team content, String actor) {
        archives.lockWrites();
        validate(content);
        media.requireAvailable(content.logoUrl());
        media.requireAvailable(content.logoDarkUrl());
        content.formerLogos().forEach(logo -> media.requireAvailable(logo.url()));

        var row = repository.findById(id).orElseThrow(TournamentErrors::missing);
        RegistryArchivePolicy.requireActive(row);
        TournamentErrors.version(row.getVersion(), version);

        row.setContent(content, actor);
        repository.flush();

        return TournamentViews.view(row, row.getContent());
    }

    private void validate(Team content) {
        if (content == null) {
            throw TournamentErrors.invalid("content is required.");
        }
        TournamentErrors.code(content.code());
        if (!SourceUrls.valid(content.logoUrl())) {
            throw TournamentErrors
                    .invalid("logoUrl must be an absolute HTTP or HTTPS URL without embedded credentials.");
        }
        if (!SourceUrls.valid(content.logoDarkUrl())) {
            throw TournamentErrors
                    .invalid("logoDarkUrl must be an absolute HTTP or HTTPS URL without embedded credentials.");
        }
        TournamentErrors.required(content.name(), "name");
        if (content.division() == Division.OPEN) {
            throw TournamentErrors.invalid("division of a team must be MEN or WOMEN.");
        }
        validateAliases(content);
        validateFormerLogos(content.formerLogos());
    }

    /** The logos a team used before, with the version of the team they belong to. */
    public record FormerLogos(
            long version,
            List<FormerLogo> items
    ) {
    }

    /** Read without signing in, by the team's page: a team in the trash has none to show. */
    public FormerLogos formerLogos(UUID id) {
        var row = repository.findById(id).filter(found -> found.getDeletedAt() == null)
                .orElseThrow(TournamentErrors::missing);
        return new FormerLogos(row.getVersion(), row.getContent().formerLogos());
    }

    private static void validateFormerLogos(List<FormerLogo> logos) {
        if (logos.size() > MAX_FORMER_LOGOS) {
            throw TournamentErrors.invalid("Keep at most " + MAX_FORMER_LOGOS + " former logos.");
        }
        var urls = new HashSet<String>();
        for (var logo : logos) {
            if (logo == null || logo.url() == null || logo.url().isBlank() || !SourceUrls.valid(logo.url())) {
                throw TournamentErrors.invalid(
                        "formerLogos.url must be an absolute HTTP or HTTPS URL without embedded credentials.");
            }
            if (!urls.add(logo.url())) {
                throw TournamentErrors.invalid("formerLogos must not repeat a logo.");
            }
            if (logo.label() != null && logo.label().length() > ReferenceLabels.MAX_LABEL) {
                throw TournamentErrors
                        .invalid("formerLogos.label must not exceed " + ReferenceLabels.MAX_LABEL + " characters.");
            }
            if (!SourceUrls.valid(logo.sourceUrl())) {
                throw TournamentErrors.invalid(
                        "formerLogos.sourceUrl must be an absolute HTTP or HTTPS URL without embedded credentials.");
            }
            var from = firstDay(logo.usedFrom(), "usedFrom");
            var until = lastDay(logo.usedUntil(), "usedUntil");
            if (from != null && until != null && from.isAfter(until)) {
                throw TournamentErrors.invalid("formerLogos.usedFrom must not come after usedUntil.");
            }
        }
    }

    private static LocalDate firstDay(String value, String field) {
        var date = partialDate(value, field);
        return date == null ? null : date[0];
    }

    private static LocalDate lastDay(String value, String field) {
        var date = partialDate(value, field);
        return date == null ? null : date[1];
    }

    /** The first and last day a year, a month or a day stands for. */
    private static LocalDate[] partialDate(String value, String field) {
        if (value == null) {
            return null;
        }
        if (!PARTIAL_DATE.matcher(value).matches()) {
            throw TournamentErrors.invalid("formerLogos." + field + " must be a year, a year-month or a date.");
        }
        try {
            var parts = value.split("-");
            var year = Integer.parseInt(parts[0]);
            if (parts.length == 1) {
                return new LocalDate[] {LocalDate.of(year, 1, 1), LocalDate.of(year, 12, 31)};
            }
            var month = YearMonth.of(year, Integer.parseInt(parts[1]));
            if (parts.length == 2) {
                return new LocalDate[] {month.atDay(1), month.atEndOfMonth()};
            }
            var day = LocalDate.of(year, month.getMonthValue(), Integer.parseInt(parts[2]));
            return new LocalDate[] {day, day};
        } catch (DateTimeException error) {
            throw TournamentErrors.invalid("formerLogos." + field + " must be a year, a year-month or a date.");
        }
    }

    private static void validateAliases(Team content) {
        if (content.shortName() != null && content.shortName().length() > ReferenceLabels.MAX_LABEL) {
            throw TournamentErrors
                    .invalid("shortName must not exceed " + ReferenceLabels.MAX_LABEL + " characters.");
        }
        if (!ReferenceLabels.validAliases(content.aliases())) {
            throw TournamentErrors
                    .invalid("Use at most " + ReferenceLabels.MAX_ALIASES + " unique team aliases of 1 to "
                            + ReferenceLabels.MAX_LABEL + " characters each.");
        }
    }

    public Impact deletionImpact(UUID id) {
        var row = repository.findById(id).orElseThrow(TournamentErrors::missing);
        return archives.impact(RegistryKind.TEAM, row);
    }

    public State lifecycle(UUID id, Long version, Action action, String actor) {
        archives.lockWrites();
        var row = repository.findById(id).orElseThrow(TournamentErrors::missing);
        archives.mutate(RegistryKind.TEAM, row, row.getContent(), version, action, actor);
        repository.flush();
        return RegistryArchivePolicy.state(row);
    }
}
