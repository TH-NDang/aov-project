package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.HeroSearchIndexView;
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
@Tag(name = "hero")
public interface HeroSearchIndexApi {
    @Operation(operationId = "heroSearchIndexApi_read", summary = "Index - hero search", description = "What the Wiki's site search finds of heroes beyond the hero list, in one small answer: every skin of the skin library and every skill of the heroes readers see in the market today, grouped by hero (id, code and name in the locale) and sorted by hero code. A skin has its key, name, badge code, badge group and one picture (its portrait, else its head or artwork, with the focal point); the large artwork is left out; a skill has its key, its slot (0 the passive, 1 to 3 the abilities, absent when unknown), its name in the locale (or the nearest one it has) and its icon, the hero's skill image library standing in as on the hero page. Texts, prices and picture copies are left out. groups names the badge groups in use as /skins does. Heroes with neither skins nor skills are left out. Public read endpoint; only region and locale are accepted.", parameters = @Parameter(name = "If-None-Match", in = ParameterIn.HEADER, schema = @Schema(type = "string"), description = "Previously returned ETag; a matching representation returns 304 without a body."), responses = {
            @ApiResponse(responseCode = "200", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Successful operation.", content = @Content(mediaType = "application/json", schema = @Schema(implementation = HeroSearchIndexView.class))),
            @ApiResponse(responseCode = "304", headers = {
                    @Header(name = "ETag", description = "Representation entity tag.", schema = @Schema(type = "string")),
                    @Header(name = "Cache-Control", description = "Cache policy for this representation.", schema = @Schema(type = "string"))}, description = "Representation not modified; no response body.", content = @Content),
            @ApiResponse(responseCode = "400", description = "Unknown query parameter, unknown market or a locale that is not canonical BCP 47.", content = @Content)
    })
    ResponseEntity<HeroSearchIndexView> read(
            @Parameter(description = "Market code, default VN.") String region,
            @Parameter(description = "Canonical BCP 47 locale, default vi-VN.") String locale,
            @Parameter(hidden = true) HttpServletRequest request);
}
