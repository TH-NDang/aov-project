package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.skilldemo.application.SaveSkillDemoCommand;
import com.wikiaov.hero.internal.skilldemo.application.SkillDemoView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "hero")
public interface SkillDemosApi {
    @Operation(operationId = "skillDemosApi_published", summary = "Read the clips that show a hero's abilities", description = "Clips filmed in the game, in the order the Wiki plays them as one film: each names its video and the still to show before it plays, the ability it shows (null for a combo), and its situations. A situation starts at a second of the clip and runs until the next one; it lists what to notice, with a spot in percent of the frame or none for a line of words, and where the picture is slowed down. All words come in every language, the files hold none. A hero without clips answers an empty list. Public; answers carry an entity tag.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "304", description = "The caller already holds this answer.", content = @Content),
            @ApiResponse(responseCode = "404", description = "HERO_NOT_FOUND: the hero does not exist or is not published.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    ResponseEntity<SkillDemoView.Public> published(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(hidden = true) HttpServletRequest request, @Parameter(hidden = true) WebRequest web);

    @Operation(operationId = "skillDemosApi_admin", summary = "List a hero's ability clips for editors", description = "Every clip of the hero, published or not, with the version to send back when changing it. Requires catalog:read.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "HERO_NOT_FOUND: the hero does not exist.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    SkillDemoView.Admin admin(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "skillDemosApi_save", summary = "Set one ability clip of a hero", description = "Adds a clip or replaces everything it shows and says; readers of a published hero see it at once. Both files are media assets of type SKILL_DEMO with bytes: the video an MP4, the still a picture. expectedVersion is the version read, left out for a new clip. Requires hero:write.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "404", description = "HERO_NOT_FOUND: the hero does not exist.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "409", description = "HERO_SKILL_DEMO_CONFLICT: the clip changed since it was read.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "422", description = "HERO_INVALID_CONTENT: the situations are out of order, point outside themselves or repeat a locale. HERO_INVALID_MEDIA: a file cannot be used.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    SkillDemoView.Item save(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Key of the clip within the hero, such as skill-1-1 or combo.") String demoKey,
            @Valid SaveSkillDemoCommand body);

    @Operation(operationId = "skillDemosApi_remove", summary = "Take one ability clip off a hero", description = "The hero loses the clip at once. The two files stay in the media library, no longer in use. Requires hero:write.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "204", description = "The hero no longer has the clip.", content = @Content),
            @ApiResponse(responseCode = "404", description = "HERO_SKILL_DEMO_NOT_FOUND: the hero has no such clip.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem"))),
            @ApiResponse(responseCode = "409", description = "HERO_SKILL_DEMO_CONFLICT: the clip changed since it was read.", content = @Content(mediaType = "application/problem+json", schema = @Schema(ref = "#/components/schemas/ApiProblem")))
    })
    void remove(@Parameter(description = "Hero identifier.") UUID heroId,
            @Parameter(description = "Key of the clip within the hero.") String demoKey,
            @Parameter(description = "Version of the clip the caller read.") long expectedVersion);
}
