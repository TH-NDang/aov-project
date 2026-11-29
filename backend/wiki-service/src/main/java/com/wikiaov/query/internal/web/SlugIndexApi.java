package com.wikiaov.query.internal.web;

import com.wikiaov.query.internal.application.SlugIndex;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.enums.ParameterIn;
import io.swagger.v3.oas.annotations.headers.Header;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "public slugs")
public interface SlugIndexApi {

    @Operation(operationId = "slugIndexApi_index", summary = "Index - public slugs", description = "Every public slug of the Wiki, for building and resolving its per-language paths: one entry per hero (forms excluded: a form's path is its hero's slug and the form key), item, arcana, spell and enchantment that readers can see now, per glossary term and per published game mode, sorted by kind, then code. An entry whose only published revisions belong to a patch whose release is still scheduled is listed once the release comes due. Each entry has the current slug per locale (only locales that have one; others use the code), the retired slugs per locale that still lead to it, oldest first, and other identifiers that still resolve, such as legacy hero codes. A term has no id; its code is its reference key. Public read endpoint. No query parameters are accepted.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(implementation = SlugIndex.class))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content)
    })
    ResponseEntity<SlugIndex> index(@Parameter(hidden = true) HttpServletRequest request);
}
