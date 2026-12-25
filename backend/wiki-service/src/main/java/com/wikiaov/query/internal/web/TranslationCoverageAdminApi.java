package com.wikiaov.query.internal.web;

import com.wikiaov.query.internal.application.TranslationCoverageView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "translation coverage admin")
public interface TranslationCoverageAdminApi {

    @Operation(operationId = "translationCoverageAdminApi_read", summary = "Read - translation coverage", description = "How far catalog content is translated: one entry per hero profile, hero skill, hero skin, item, arcana, enchantment, spell (and spell target), glossary term and part of a game mode, its auto-chess guide or its map that readers can open, read from the revision readers have now, not from one of a patch still on the test server unless the entry has no other; drafts are not counted. Each entry lists its text fields with the text to translate from ('source': the Vietnamese one, else that of the first locale it is written in), the locales each one has text in ('written') and the locales whose text repeats the Vietnamese word for word while it has Vietnamese letters ('copied'). A field no locale has text for is left out. 'locales' lists every locale some entry has text in, Vietnamese first. Requires a valid bearer token with catalog:read. No query parameters are accepted.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    TranslationCoverageView read(@Parameter(hidden = true) HttpServletRequest request);
}
