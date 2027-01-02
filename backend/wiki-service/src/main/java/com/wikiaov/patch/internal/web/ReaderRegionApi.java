package com.wikiaov.patch.internal.web;

import com.wikiaov.patch.internal.application.response.ReaderRegionView;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;

/** HTTP API documentation contract. Runtime mappings, binding and logic remain on the controller. */
@Tag(name = "region")
public interface ReaderRegionApi {

    @Operation(operationId = "readerRegionApi_select", summary = "Select - reader region", description = "The region the caller's network address belongs to: VN, TH or ID, the regions whose Windows clock is the same. Code is null for any other address. Public read endpoint. Query parameters are rejected.", responses = {
            @ApiResponse(responseCode = "200", description = "Successful operation.", useReturnTypeSchema = true)
    })
    ResponseEntity<ReaderRegionView> select(@Parameter(hidden = true) HttpServletRequest request);
}
