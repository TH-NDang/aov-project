package com.wikiaov.item.internal.web;

import com.wikiaov.item.internal.oldicon.application.ItemOldIcons;
import com.wikiaov.item.internal.oldicon.application.ItemOldIconsView;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ROOT + "/items/old-icons")
public class ItemOldIconsPublicController implements ItemOldIconsPublicApi {
    private final ItemOldIcons icons;

    public ItemOldIconsPublicController(ItemOldIcons icons) {
        this.icons = icons;
    }

    @Override
    @GetMapping(version = "1")
    public ItemOldIconsView list(HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return icons.published();
    }
}
