package com.wikiaov.community.tournament.internal.formats.application;

import com.wikiaov.community.platform.ApiException;
import com.wikiaov.community.platform.CommunityActor;
import com.wikiaov.community.tournament.internal.application.TournamentErrorCode;
import com.wikiaov.community.tournament.internal.application.TournamentErrors;
import com.wikiaov.community.tournament.internal.formats.domain.FormatRules;
import com.wikiaov.community.tournament.internal.formats.domain.FormatStage;
import com.wikiaov.community.tournament.internal.formats.persistence.FormatTemplateRecord;
import com.wikiaov.community.tournament.internal.formats.persistence.FormatTemplateRecord.Content;
import com.wikiaov.community.tournament.internal.formats.persistence.FormatTemplateRecord.Edit;
import com.wikiaov.community.tournament.internal.formats.persistence.FormatTemplateRepository;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRecord;
import com.wikiaov.community.tournament.internal.planning.persistence.CompetitionPlanRepository;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The shared formats of Admin (spec 04, shared formats; ADR-041). A tournament copies a format's stage rules into its
 * own plan and remembers which format and version it copied. Changing a format never rewrites a tournament: each use
 * says whether the tournament still carries the format's rules and which version it copied, so Admin can offer to
 * apply the change.
 */
@Service
public class FormatTemplates {
    private static final int NAME_LIMIT = 200;

    private final FormatTemplateRepository templates;
    private final CompetitionPlanRepository plans;

    public FormatTemplates(FormatTemplateRepository templates, CompetitionPlanRepository plans) {
        this.templates = templates;
        this.plans = plans;
    }

    /** What Admin sends to create a format, or to change one at the version it read. */
    public record Write(
            @Nullable Long version,
            @Nullable String name,
            @Nullable String note,
            @Nullable List<FormatStage> stages
    ) {
    }

    /** A tournament that remembers the format: the version it copied and whether its stages still match. */
    public record Use(
            UUID tournamentId,
            long templateVersion,
            boolean same
    ) {
    }

    public record View(
            UUID id,
            long version,
            String name,
            @Nullable String note,
            List<FormatStage> stages,
            Instant createdAt,
            Instant updatedAt,
            @Nullable String editedByName,
            List<Use> uses
    ) {
    }

    /** Every format by name, each with the tournaments that remember it. */
    @PreAuthorize("hasAuthority('tournament:read')")
    @Transactional(readOnly = true)
    public List<View> list() {
        var uses = uses();
        return templates.findAllByOrderByNameAscIdAsc().stream()
                .map(record -> view(record, uses.getOrDefault(record.getId(), List.of()))).toList();
    }

    @PreAuthorize("hasAuthority('tournament:read') and hasAuthority('tournament:write')")
    @Transactional
    public View create(Write input) {
        var record = FormatTemplateRecord.create(content(input), edit());
        return view(templates.saveAndFlush(record), List.of());
    }

    /** Changes the format at the version Admin read; tournaments that copied it keep their own rules. */
    @PreAuthorize("hasAuthority('tournament:read') and hasAuthority('tournament:write')")
    @Transactional
    public View update(UUID id, Write input) {
        var content = content(input);
        var record = templates.findWithLockById(id).orElseThrow(FormatTemplates::missing);
        TournamentErrors.version(record.getVersion(), input.version());

        record.change(content, edit());
        var saved = templates.saveAndFlush(record);
        return view(saved, uses().getOrDefault(id, List.of()));
    }

    /** Removes the format; tournaments that remember it keep their rules and the format's name. */
    @PreAuthorize("hasAuthority('tournament:read') and hasAuthority('tournament:write')")
    @Transactional
    public void remove(UUID id) {
        CommunityActor.require();
        var record = templates.findWithLockById(id).orElseThrow(FormatTemplates::missing);

        templates.delete(record);
    }

    private Map<UUID, List<Use>> uses() {
        var formats = templates.findAll().stream()
                .collect(Collectors.toMap(FormatTemplateRecord::getId, FormatTemplateRecord::getStages));
        return plans.findAllById(templates.remembering()).stream()
                .filter(plan -> plan.getContent() != null && plan.getContent().formatTemplate() != null)
                .sorted(Comparator.comparing(CompetitionPlanRecord::getId))
                .map(plan -> use(plan, formats))
                .collect(Collectors.groupingBy(Remembered::templateId,
                        Collectors.mapping(Remembered::use, Collectors.toList())));
    }

    private static Remembered use(CompetitionPlanRecord plan, Map<UUID, List<FormatStage>> formats) {
        var ref = plan.getContent().formatTemplate();
        var stages = formats.get(ref.id());
        boolean same = stages != null && FormatRules.same(stages, plan.getContent().stages());
        return new Remembered(ref.id(), new Use(plan.getId(), ref.version(), same));
    }

    private record Remembered(
            UUID templateId,
            Use use
    ) {
    }

    private static Content content(Write input) {
        try {
            FormatRules.check(input.name(), input.note(), input.stages());
        } catch (IllegalArgumentException invalid) {
            throw TournamentErrors.invalid(invalid.getMessage());
        }
        String note = input.note() == null ? "" : input.note().strip();
        return new Content(input.name().strip(), note.isEmpty() ? null : note, List.copyOf(input.stages()));
    }

    private static Edit edit() {
        var actor = CommunityActor.require();
        String name = actor.name().strip();
        return new Edit(actor.key(), name.isEmpty() ? null : name.substring(0, Math.min(name.length(), NAME_LIMIT)),
                Instant.now());
    }

    private static ApiException missing() {
        return new ApiException(TournamentErrorCode.TOURNAMENT_RECORD_NOT_FOUND, "The format does not exist.");
    }

    private static View view(FormatTemplateRecord record, List<Use> uses) {
        return new View(record.getId(), record.getVersion(), record.getName(), record.getNote(), record.getStages(),
                record.getCreatedAt(), record.getUpdatedAt(), record.getEditedByName(), uses);
    }
}
