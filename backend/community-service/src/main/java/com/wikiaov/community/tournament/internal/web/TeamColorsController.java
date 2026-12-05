package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.tournament.internal.teamcolors.application.TeamColors;
import com.wikiaov.community.tournament.internal.teamcolors.application.TeamColors.Logo;
import com.wikiaov.community.tournament.internal.teamcolors.application.TeamColors.Logos;
import com.wikiaov.community.tournament.internal.teamcolors.domain.LogoPalette.Reading;
import com.wikiaov.community.tournament.internal.teamcolors.domain.LogoRaster;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class TeamColorsController implements TeamColorsApi {
    private final TeamColors colors;

    public TeamColorsController(TeamColors colors) {
        this.colors = colors;
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/team-colors", version = "1")
    public Reading read(@RequestBody Logos body) {
        return colors.read(body);
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/team-colors/pixels", version = "1")
    public LogoRaster pixels(@RequestBody Logo body) {
        return colors.pixels(body);
    }
}
