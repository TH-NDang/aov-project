package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.QueryParameters;
import com.wikiaov.community.tournament.internal.broadcasts.application.BroadcastUpdates;
import com.wikiaov.community.tournament.internal.broadcasts.application.BroadcastUpdates.Settings;
import com.wikiaov.community.tournament.internal.broadcasts.application.BroadcastUpdates.View;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(path = ApiPaths.ADMIN + "/competitions")
public class BroadcastFollowController implements BroadcastFollowApi {
    private final BroadcastUpdates updates;

    public BroadcastFollowController(BroadcastUpdates updates) {
        this.updates = updates;
    }

    @Override
    @GetMapping(path = "/{id}/broadcasts", version = "1")
    public View view(@PathVariable UUID id, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return updates.view(id);
    }

    @Override
    @PutMapping(path = "/{id}/broadcasts", version = "1")
    public View settle(@PathVariable UUID id, @RequestBody Settings body) {
        return updates.settle(id, body);
    }

    @Override
    @PostMapping(path = "/{id}/broadcasts/run", version = "1")
    public View run(@PathVariable UUID id) {
        return updates.runNow(id);
    }
}
