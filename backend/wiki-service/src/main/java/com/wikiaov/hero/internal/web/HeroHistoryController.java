package com.wikiaov.hero.internal.web;

import com.wikiaov.hero.internal.history.application.HeroHistory;
import com.wikiaov.hero.internal.history.application.HeroHistoryEntryCommand;
import com.wikiaov.hero.internal.history.application.HeroHistoryView;
import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.CreatedId;
import com.wikiaov.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.ADMIN + "/heroes/{heroId}/history")
public class HeroHistoryController implements HeroHistoryApi {
    private final HeroHistory history;

    public HeroHistoryController(HeroHistory history) {
        this.history = history;
    }

    @Override
    @GetMapping(version = "1")
    public HeroHistoryView.Admin read(@PathVariable UUID heroId, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return history.read(heroId);
    }

    @Override
    @PostMapping(version = "1")
    @ResponseStatus(HttpStatus.CREATED)
    public CreatedId record(@PathVariable UUID heroId, @RequestBody HeroHistoryEntryCommand body,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return new CreatedId(history.record(heroId, body));
    }

    @Override
    @PutMapping(path = "/{entryId}", version = "1")
    public HeroHistoryView.Saved revise(@PathVariable UUID heroId, @PathVariable UUID entryId,
            @RequestBody HeroHistoryEntryCommand body, HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of());
        return history.revise(heroId, entryId, body);
    }

    @Override
    @DeleteMapping(path = "/{entryId}", version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable UUID heroId, @PathVariable UUID entryId, @RequestParam long expectedVersion,
            HttpServletRequest request) {
        QueryParameters.requireOnly(request, Set.of("expectedVersion"));
        history.remove(heroId, entryId, expectedVersion);
    }
}
