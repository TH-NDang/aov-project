package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.QueryParameters;
import com.wikiaov.community.tournament.internal.tiers.application.TierRuleBook;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(path = ApiPaths.ADMIN + "/tournament-tiers")
public class TournamentTierController implements TournamentTierApi {
    private final TierRuleBook rules;

    public TournamentTierController(TierRuleBook rules) {
        this.rules = rules;
    }

    @Override
    @GetMapping(path = "/rules", version = "1")
    public List<TierRuleBook.View> rules(HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return rules.all();
    }
}
