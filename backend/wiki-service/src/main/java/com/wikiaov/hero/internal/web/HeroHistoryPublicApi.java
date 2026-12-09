package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.history.application.HeroHistoryView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.http.ResponseEntity;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "hero history")
public interface HeroHistoryPublicApi {

    @Operation(operationId = "heroHistoryPublicApi_read", summary = "Read - published hero history", description = "The memorable moments of a published hero that patch notes do not hold, such as the hero it replaced, a former name or an old look, in the requested locale with fallback, oldest first (ADR-044). Releases and reworks are read from the hero's changes; the hero's recorded release in the market read comes with them (ADR-052). Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    ResponseEntity<HeroHistoryView.Public> read(@Parameter(description = "Hero id identifier.") UUID heroId,
            @Parameter(description = "Locale of the words, falling back to English then Vietnamese.") String locale,
            @Parameter(description = "Market code of the release, default VN.") String region,
            @Parameter(hidden = true) HttpServletRequest request);
}
