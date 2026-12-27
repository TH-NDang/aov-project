package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.QueryParameters;
import com.wikiaov.community.tournament.internal.registry.application.PlayerAddresses;
import com.wikiaov.community.tournament.internal.registry.application.PlayerAddresses.PlayerAddress;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(path = ApiPaths.ROOT + "/players")
public class PlayerAddressController implements PlayerAddressApi {
    private final PlayerAddresses addresses;

    public PlayerAddressController(PlayerAddresses addresses) {
        this.addresses = addresses;
    }

    @Override
    @GetMapping(path = "/{id}/address", version = "1")
    public PlayerAddress address(@PathVariable UUID id, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return addresses.of(id);
    }
}
