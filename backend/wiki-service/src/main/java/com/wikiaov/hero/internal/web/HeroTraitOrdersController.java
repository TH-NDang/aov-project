package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.domain.HeroContent.TraitCode;
import com.wikiaov.hero.internal.traits.application.HeroTraitOrders;
import com.wikiaov.hero.internal.traits.application.HeroTraitOrders.Board;
import com.wikiaov.hero.internal.traits.application.HeroTraitOrders.SetOrder;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping(ApiPaths.ADMIN + "/hero-trait-orders")
public class HeroTraitOrdersController implements HeroTraitOrdersApi {
    private final HeroTraitOrders orders;

    @Override
    @GetMapping(version = "1")
    public Board board(@RequestParam(defaultValue = "VN") String region, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("region"));
        return orders.board(region);
    }

    @Override
    @PutMapping(path = "/{code}", version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void set(@PathVariable TraitCode code, @RequestBody SetOrder input) {
        orders.set(code, input);
    }
}
