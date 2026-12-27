package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.HeroChangeEntry;
import com.wikiaov.hero.internal.application.response.HeroAssessmentView;
import com.wikiaov.hero.internal.application.response.HeroChangeTextsView;
import com.wikiaov.hero.internal.application.response.HeroPatchView;
import com.wikiaov.hero.internal.application.response.HeroReasonView;
import com.wikiaov.hero.internal.application.response.HeroSkillTextView;
import com.wikiaov.hero.internal.change.application.HeroChangeEditCommand;
import com.wikiaov.hero.internal.change.application.HeroChangeOrderCommand;
import com.wikiaov.hero.internal.change.application.HeroChangeTextsCommand;
import com.wikiaov.hero.internal.change.application.HeroPatchChanges;
import com.wikiaov.hero.internal.change.application.HeroSkillTextUpdates;
import com.wikiaov.hero.internal.domain.HeroChanges;
import com.wikiaov.platform.CreatedId;
import com.wikiaov.platform.PageLimits;
import com.wikiaov.platform.PageSlice;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.parameters.RequestBody;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "hero changes")
public interface HeroChangesApi {

    @Operation(operationId = "heroChangesApi_record", summary = "Record - hero changes", description = "Record for hero changes. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Direct authorization checks: hasAuthority('patch:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "201", description = "Resource created.", useReturnTypeSchema = true)
    })
    CreatedId record(@Parameter(description = "Id identifier.") UUID id,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid HeroChanges.Record body);

    @Operation(operationId = "heroChangesApi_assess", summary = "Assess - hero changes", description = "Assess for hero changes. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Direct authorization checks: hasAuthority('patch:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroAssessmentView assess(@Parameter(description = "Id identifier.") UUID id,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) HeroPatchChanges.AssessmentInput input);

    @Operation(operationId = "heroChangesApi_reason", summary = "Reason - hero changes", description = "Sets, corrects or removes the developer's reason of a hero change set in one locale, as the official patch notes give it. The text is stripped and holds at most 4000 characters; a blank or null reason removes it and answers version 0. expectedVersion is the version read with the entry's reason in that locale, 0 when it has none; another value is a conflict. Stays open after recorded changes are locked, like the overall assessment. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Direct authorization checks: hasAuthority('patch:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroReasonView reason(@Parameter(description = "Change set identifier.") UUID changeSetId,
            @Parameter(description = "Canonical BCP 47 locale of the reason.") String locale,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) HeroPatchChanges.ReasonInput input);

    @Operation(operationId = "heroChangesApi_texts", summary = "Texts - hero changes", description = "Writes what Vietnamese sentences of the recorded hero changes say in one of the readers' locales other than vi-VN (ADR-094): summaries, developer's reasons, mechanic names, line texts and worded values alike. A translation belongs to the sentence word for word, wherever it is recorded; a blank or null text removes it, and sentences the body does not name stay. The recorded change sets are not touched. At most 500 sentences per request, each once. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Direct authorization checks: hasAuthority('patch:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroChangeTextsView texts(@Parameter(description = "Reader locale of the translations.") String locale,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid HeroChangeTextsCommand body);

    @Operation(operationId = "heroChangesApi_edit", summary = "Edit - hero changes", description = "Rewrites a recorded hero change set in place: its source link, the summaries of the listed locales (other locales stay) and every line, checked as when recording. Hero, patch, source kind, revisions, assessment and position stay. What a mechanic did before follows the first new line of the same mechanic. Answers 409 HERO_PATCH_CHANGE_LOCKED once edits are closed by configuration. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Direct authorization checks: hasAuthority('patch:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "204", description = "Successful operation.")
    })
    void edit(@Parameter(description = "Change set identifier.") UUID changeSetId,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid HeroChangeEditCommand body);

    @Operation(operationId = "heroChangesApi_reorder", summary = "Reorder - hero changes", description = "Sets the order in which a patch variant lists its hero change sets, in Admin and on the public patch page. The body names every change set of the variant exactly once; a list that misses or adds one is a conflict, a repeated id is invalid content. A change set recorded later has no place and is listed first. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Direct authorization checks: hasAuthority('patch:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "204", description = "Successful operation.")
    })
    void reorder(@Parameter(description = "Patch variant identifier.") UUID id,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid HeroChangeOrderCommand body);

    @Operation(operationId = "heroChangesApi_recordPrevious", summary = "Record previous - hero changes", description = "Adds what a mechanic did before its change, written by an editor from a cited http(s) source; at most once per mechanic change and never edited. The recorded change and the derived patch view stay unchanged. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Direct authorization checks: hasAuthority('patch:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "201", description = "Resource created.", useReturnTypeSchema = true)
    })
    CreatedId recordPrevious(@Parameter(description = "Change set identifier.") UUID changeSetId,
            @Parameter(description = "Mechanic change identifier.") UUID changeId,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) HeroPatchChanges.PreviousInput input);

    @Operation(operationId = "heroChangesApi_authoringChanges", summary = "Authoring changes - hero changes", description = "Authoring changes for hero changes. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    List<HeroChangeEntry> authoringChanges(@Parameter(description = "Id identifier.") UUID id,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroChangesApi_patchView", summary = "Patch view - hero changes", description = "Hero gameplay data at a patch, derived on read from a selected published anchor (or the automatic anchor when omitted) and the recorded change sets; derived and carried values are marked and never stored. Requires a valid bearer token with catalog:read. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroPatchView patchView(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(description = "Patch variant whose data is derived.") UUID patchVariantId,
            @Parameter(description = "Optional published revision of this hero and ruleset with a known effective patch.") UUID anchorRevisionId,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroChangesApi_skillText", summary = "Skill text - hero changes", description = "The patches after a published revision's own whose recorded changes alter skill text, oldest first, and what writing their numbers into the revision's skills does: for each skill line whether its old value was found once and replaced (APPLIED, with the places and description languages), already matched (UNCHANGED), not found, found more than once (AMBIGUOUS), written in words the rewriter does not read (NOT_READ) or naming no skill of the hero; and the mechanic lines an editor writes by hand. Each patch starts from the text the earlier ones left. Nothing is stored. Requires a valid bearer token with catalog:read. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroSkillTextView skillText(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(description = "Published revision of the hero with a known effective patch.") UUID revisionId,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "heroChangesApi_skillTextDraft", summary = "Skill text draft - hero changes", description = "Opens a GAME_PATCH draft of a published revision, effective from a later patch of its ruleset, with the numbers of every recorded skill change after the revision's patch up to that one written into its skills, and answers the draft with the same report as the skill text read. Mechanic lines and lines that could not be placed stay for an editor. The hero must have no draft of the ruleset (409 HERO_DRAFT_EXISTS), and some recorded change up to the patch must alter skill text. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Direct authorization checks: hasAuthority('hero:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "201", description = "Resource created.", useReturnTypeSchema = true)
    })
    HeroSkillTextView.Draft skillTextDraft(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(description = "Published revision the draft starts from.") UUID revisionId,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid HeroSkillTextUpdates.DraftInput body);

    @Operation(operationId = "heroChangesApi_history", summary = "History - hero changes", description = "One page of the changes released patches made to a hero in a market, each with its patch. Public read endpoint. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    ResponseEntity<PageSlice<HeroChangeEntry>> history(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(description = "Region code used to resolve the published gameplay context.") String region,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(description = "Zero-based page index.") @Min(0) int page,
            @Parameter(description = "Maximum number of entries in a page.") @Min(1) @Max(PageLimits.MAX_SIZE) int size,
            @Parameter(hidden = true) HttpServletRequest request);
}
