package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.QueryParameters;
import com.wikiaov.community.tournament.internal.domain.TournamentContent.FormerLogo;
import com.wikiaov.community.tournament.internal.registry.application.PublicTeams;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;

@RestController
public class TeamPublicController implements TeamPublicApi {
    /** Part of every tag: a release that answers in another shape must not leave browsers with the old one. */
    private static final String SHAPE = "former-logos-1";

    private final PublicTeams teams;

    public TeamPublicController(PublicTeams teams) {
        this.teams = teams;
    }

    /** The logos a team used before, oldest first. */
    public record FormerLogoList(
            List<FormerLogo> items
    ) {
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/teams/{id}/former-logos", version = "1")
    public ResponseEntity<FormerLogoList> formerLogos(@PathVariable UUID id, HttpServletRequest request,
            WebRequest web) {
        QueryParameters.requireOnly(request, Set.of());
        var logos = teams.formerLogos(id);
        return TaggedAnswers.answer(web, SHAPE + "-" + id + "-" + logos.version(),
                () -> new FormerLogoList(logos.items()));
    }
}
