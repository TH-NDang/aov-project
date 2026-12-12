package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.gallery.application.HeroArtStatesView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;

@Tag(name = "hero")
public interface HeroArtStatePublicApi {
    @Operation(operationId = "heroArtStatePublicApi_list", summary = "List the looks that go through states", description = "Heroes and skins whose picture has several states, such as a hero with a male and a female body, as {heroId, skinKey, states[{label, image}]}. skinKey is null for the hero's own look. A hero with forms is keyed by the form's id. Only looks with two states or more, in the order lists show them. Not paged: few looks have states.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    HeroArtStatesView list(@Parameter(hidden = true) HttpServletRequest request);
}
