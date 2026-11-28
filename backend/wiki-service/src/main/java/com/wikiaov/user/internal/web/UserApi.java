package com.wikiaov.user.internal.web;

import com.wikiaov.media.AvatarUploads;
import com.wikiaov.platform.PageSlice;
import com.wikiaov.user.internal.application.response.ProfileCards;
import com.wikiaov.user.internal.application.response.UserProfile;
import com.wikiaov.user.internal.web.UserController.AvatarRequest;
import com.wikiaov.user.internal.web.request.ProfileRequest;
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
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller; validation is inherited from this interface. */
@Tag(name = "user")
public interface UserApi {

    @Operation(operationId = "userApi_self", summary = "Self - user", description = "Self for user. Requires a valid bearer token; profile ownership and user capabilities are enforced by the application. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    UserProfile self(@Parameter(hidden = true) HttpServletRequest http);

    @Operation(operationId = "userApi_saveSelf", summary = "Save self - user", description = "Save self for user. Requires a valid bearer token; profile ownership and user capabilities are enforced by the application. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    UserProfile saveSelf(@Parameter(hidden = true) HttpServletRequest http,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid ProfileRequest body);

    @Operation(operationId = "userApi_cards", summary = "Read profile cards", description = "Reads the public cards of saved profiles by their public keys (ADR-039): introduction, avatar and cover, as Stream member pages draw them. At most 60 keys; keys without a saved profile are left out. Never cached, because avatar URLs expire after 15 minutes. Unrecognized query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true),
            @ApiResponse(responseCode = "400", description = "More than 60 keys, or a key that is not a UUID.")
    })
    ResponseEntity<ProfileCards> cards(@Parameter(hidden = true) HttpServletRequest http,
            @Parameter(description = "Public profile keys, separated by commas.") List<UUID> keys);

    @Operation(operationId = "userApi_list", summary = "List - user", description = "List for user. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Unrecognized query parameters are rejected. Direct authorization checks: hasAuthority('user:read').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    PageSlice<UserProfile> list(@Parameter(hidden = true) HttpServletRequest http,
            @Parameter(description = "Search text.") @Size(max = 80) String search,
            @Parameter(description = "Zero-based page index.") @Min(0) @Max(1000000) int page,
            @Parameter(description = "Maximum number of entries in a page.") @Min(1) @Max(100) int size);

    @Operation(operationId = "userApi_get", summary = "Get - user", description = "Get for user. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Unrecognized query parameters are rejected. Direct authorization checks: hasAuthority('user:read').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    UserProfile get(@Parameter(hidden = true) HttpServletRequest http,
            @Parameter(description = "Id identifier.") UUID id);

    @Operation(operationId = "userApi_save", summary = "Save - user", description = "Save for user. Requires a valid bearer token with catalog:read; application use cases enforce additional capabilities and domain rules. Unrecognized query parameters are rejected. Direct authorization checks: hasAuthority('user:write').", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    UserProfile save(@Parameter(hidden = true) HttpServletRequest http,
            @Parameter(description = "Id identifier.") UUID id,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid ProfileRequest body);

    @Operation(operationId = "userApi_upload", summary = "Upload - user", description = "Upload for user. Requires a valid bearer token; profile ownership and user capabilities are enforced by the application. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    AvatarUploads.Ticket upload(@Parameter(hidden = true) HttpServletRequest http,
            @RequestBody(description = "JSON request. Field validation and unknown-property rejection follow the existing request type.", required = true) @Valid AvatarRequest body);

    @Operation(operationId = "userApi_complete", summary = "Complete - user", description = "Complete for user. Requires a valid bearer token; profile ownership and user capabilities are enforced by the application. Unrecognized query parameters are rejected.", security = @SecurityRequirement(name = "bearerAuth"), responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    AvatarUploads.Result complete(@Parameter(hidden = true) HttpServletRequest http,
            @Parameter(description = "Id identifier.") UUID id);
}
