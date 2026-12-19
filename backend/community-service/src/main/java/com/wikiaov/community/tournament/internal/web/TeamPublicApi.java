package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.tournament.internal.web.TeamPublicController.FormerLogoList;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.context.request.WebRequest;

@Tag(name = "teams")
public interface TeamPublicApi {
    @Operation(operationId = "teamPublicApi_formerLogos", summary = "List the logos a team used before")
    ResponseEntity<FormerLogoList> formerLogos(UUID id, @Parameter(hidden = true) HttpServletRequest request,
            @Parameter(hidden = true) WebRequest web);
}
