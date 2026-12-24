package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.tournament.internal.tiers.application.TierRuleBook;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;

/** How tournaments are put in tiers, for Admin (ADR-080). */
@Tag(name = "tournament tiers")
public interface TournamentTierApi {
    @Operation(operationId = "tournamentTierApi_rules", summary = "Every rule tiers were worked out by, the one in force first", description = "Admin (`tournament:read`). `appliedAt` is absent for the way that came with the import; `rules` is there for points only.")
    List<TierRuleBook.View> rules(@Parameter(hidden = true) HttpServletRequest request);
}
