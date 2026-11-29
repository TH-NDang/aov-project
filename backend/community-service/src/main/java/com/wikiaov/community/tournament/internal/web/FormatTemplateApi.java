package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.tournament.internal.formats.application.FormatTemplates.View;
import com.wikiaov.community.tournament.internal.formats.application.FormatTemplates.Write;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;

/** The shared formats tournaments copy their stage rules from, for Admin only (spec 04, shared formats). */
@Tag(name = "format templates")
public interface FormatTemplateApi {
    @Operation(operationId = "formatTemplateApi_list", summary = "List the shared formats and their uses")
    List<View> list(@Parameter(hidden = true) HttpServletRequest request);

    @Operation(operationId = "formatTemplateApi_create", summary = "Create a shared format")
    View create(Write body);

    @Operation(operationId = "formatTemplateApi_update", summary = "Change a shared format at the version read")
    View update(UUID id, Write body);

    @Operation(operationId = "formatTemplateApi_remove", summary = "Remove a shared format")
    ResponseEntity<Void> remove(UUID id);
}
