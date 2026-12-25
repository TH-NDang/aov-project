package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.skins.application.SkinSheet;
import com.wikiaov.hero.internal.skins.application.SkinSheetView;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/skins")
public class SkinSheetController implements SkinSheetApi {
    private final SkinSheet sheet;

    public SkinSheetController(SkinSheet sheet) {
        this.sheet = sheet;
    }

    @Override
    @GetMapping(version = "1")
    public SkinSheetView read(HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return sheet.read();
    }
}
