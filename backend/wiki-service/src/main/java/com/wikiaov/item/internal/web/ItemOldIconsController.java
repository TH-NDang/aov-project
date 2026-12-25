package com.wikiaov.item.internal.web;

import com.wikiaov.item.internal.oldicon.application.ItemOldIcons;
import com.wikiaov.item.internal.oldicon.application.ItemOldIconsView;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/items/{id}/old-icons")
public class ItemOldIconsController implements ItemOldIconsApi {
    private final ItemOldIcons icons;

    public ItemOldIconsController(ItemOldIcons icons) {
        this.icons = icons;
    }

    @Override
    @GetMapping(version = "1")
    public ItemOldIconsView.Admin read(@PathVariable UUID id, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return icons.read(id);
    }

    @Override
    @PutMapping(path = "/{assetId}", version = "1")
    public ItemOldIconsView.Admin add(@PathVariable UUID id, @PathVariable UUID assetId,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return icons.add(id, assetId);
    }

    @Override
    @DeleteMapping(path = "/{assetId}", version = "1")
    public ItemOldIconsView.Admin remove(@PathVariable UUID id, @PathVariable UUID assetId,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return icons.remove(id, assetId);
    }
}
