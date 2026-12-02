package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.application.response.HeroRevisionView;
import com.wikiaov.hero.internal.authoring.application.HeroAuthoring;
import com.wikiaov.hero.internal.authoring.application.HeroImageCommands.RemoveImagesCommand;
import com.wikiaov.platform.ApiPaths;
import java.util.UUID;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/heroes/{heroId}/drafts/{draftId}")
public class HeroImageRemovalController implements HeroImageRemovalApi {
    private final HeroAuthoring authoring;

    public HeroImageRemovalController(HeroAuthoring authoring) {
        this.authoring = authoring;
    }

    @Override
    @PostMapping(path = "/image-removals", version = "1")
    public HeroRevisionView remove(@PathVariable UUID heroId, @PathVariable UUID draftId,
            @RequestBody RemoveImagesCommand body) {
        return authoring.removeImages(heroId, draftId, body);
    }
}
