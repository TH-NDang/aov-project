package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.HeroListView;
import com.wikiaov.hero.internal.catalog.application.HeroSectionPages;
import com.wikiaov.platform.PageLimits;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.headers.Header;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "hero public")
public interface HeroPublicApi {

    @Operation(operationId = "heroPublicApi_list", summary = "List - hero public", description = "List for hero public. Public read endpoint. Unrecognized query parameters are rejected. Returns the gameplay context the list was read in and one page of heroes; item properties depend on the hero's forms and content.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(implementation = HeroListView.class))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<?> list(
            @Parameter(description = "Region code used to resolve the published gameplay context.") String region,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(description = "Zero-based page index.") @Min(0) int page,
            @Parameter(description = "Maximum number of entries in a page.") @Min(1) @Max(PageLimits.MAX_SIZE) int size,
            @Parameter(description = "Search text.") String q,
            @Parameter(description = "Hero role filter.") String role,
            @Parameter(description = "Sort expression accepted by this endpoint.") String sort,
            @Parameter(description = "Optional season; selects its latest eligible published patch.") UUID seasonId,
            @Parameter(description = "Optional patch variant the market has reached, or one on its test server; consistent with the season.") UUID patchVariantId,
            @Parameter(description = "Include unscoped baseline observations in a historical view.") boolean includeUnscoped,
            @Parameter(description = "List what players pick (heroes without forms and every form, each form naming its holding hero) instead of what readers browse (heroes, with their forms inside).") boolean playable,
            @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "heroPublicApi_detail", summary = "Detail - hero public", description = "Detail for hero public. Public read endpoint. Unrecognized query parameters are rejected. Returns the existing dynamic JSON object; property availability depends on the selected context and content.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(type = "object", additionalProperties = Schema.AdditionalPropertiesValue.TRUE))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<?> detail(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(description = "Region code used to resolve the published gameplay context.") String region,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(description = "Optional season; selects its latest eligible published patch.") UUID seasonId,
            @Parameter(description = "Optional patch variant the market has reached, or one on its test server; consistent with the season.") UUID patchVariantId,
            @Parameter(description = "Include unscoped baseline observations in a historical view.") boolean includeUnscoped,
            @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "heroPublicApi_manifest", summary = "Manifest - hero public", description = "Manifest for hero public. Public read endpoint. Unrecognized query parameters are rejected. Returns the existing dynamic JSON object; property availability depends on the selected context and content.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(type = "object", additionalProperties = Schema.AdditionalPropertiesValue.TRUE))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<?> manifest(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(description = "Region code used to resolve the published gameplay context.") String region,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(description = "Optional season; selects its latest eligible published patch.") UUID seasonId,
            @Parameter(description = "Optional patch variant the market has reached, or one on its test server; consistent with the season.") UUID patchVariantId,
            @Parameter(description = "Include unscoped baseline observations in a historical view.") boolean includeUnscoped,
            @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "heroPublicApi_sectionPROFILE", summary = "Section profile - hero public", description = "One published hero profile section by revision, without its sources and with each text in the requested locale or its fallback. Public read endpoint. Unrecognized query parameters are rejected. The representation never changes and may be cached for a year.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(implementation = HeroSectionPages.ProfilePage.class))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<HeroSectionPages.ProfilePage> sectionPROFILE(@Parameter(description = "Id identifier.") UUID id,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "heroPublicApi_sectionOVERVIEW_RATINGS", summary = "Section overview ratings - hero public", description = "One published hero overview ratings section by revision, without its sources and with each text in the requested locale or its fallback. Public read endpoint. Unrecognized query parameters are rejected. The representation never changes and may be cached for a year.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(implementation = HeroSectionPages.RatingsPage.class))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<HeroSectionPages.RatingsPage> sectionOVERVIEW_RATINGS(
            @Parameter(description = "Id identifier.") UUID id,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "heroPublicApi_sectionCOMBAT_STATS", summary = "Section combat stats - hero public", description = "One published hero combat stats section by revision, without its sources and with each text in the requested locale or its fallback. Public read endpoint. Unrecognized query parameters are rejected. The representation never changes and may be cached for a year.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(implementation = HeroSectionPages.StatsPage.class))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<HeroSectionPages.StatsPage> sectionCOMBAT_STATS(@Parameter(description = "Id identifier.") UUID id,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "heroPublicApi_sectionSKILLS", summary = "Section skills - hero public", description = "One published hero skills section by revision, without its sources and with each text in the requested locale or its fallback. Public read endpoint. Unrecognized query parameters are rejected. The representation never changes and may be cached for a year.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(implementation = HeroSectionPages.SkillsPage.class))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<HeroSectionPages.SkillsPage> sectionSKILLS(@Parameter(description = "Id identifier.") UUID id,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "heroPublicApi_sectionSKINS", summary = "Section skins - hero public", description = "One published hero skins section by revision, without its sources and with each text in the requested locale or its fallback. Public read endpoint. Unrecognized query parameters are rejected. The representation never changes and may be cached for a year.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(implementation = HeroSectionPages.SkinsPage.class))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<HeroSectionPages.SkinsPage> sectionSKINS(@Parameter(description = "Id identifier.") UUID id,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "heroPublicApi_sectionMEDIA_BINDINGS", summary = "Section media bindings - hero public", description = "One published hero media bindings section by revision, without its sources and with each text in the requested locale or its fallback. Public read endpoint. Unrecognized query parameters are rejected. The representation never changes and may be cached for a year.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(implementation = HeroSectionPages.BindingsPage.class))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<HeroSectionPages.BindingsPage> sectionMEDIA_BINDINGS(
            @Parameter(description = "Id identifier.") UUID id,
            @Parameter(description = "Requested translation locale.") String locale,
            @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);
}
