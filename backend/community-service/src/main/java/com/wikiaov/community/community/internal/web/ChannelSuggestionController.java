package com.wikiaov.community.community.internal.web;

import com.wikiaov.community.community.internal.suggestions.application.ChannelChecks;
import com.wikiaov.community.community.internal.suggestions.application.ChannelSuggestions;
import com.wikiaov.community.community.internal.suggestions.application.SuggestedChannels;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.ChannelCheck;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.Decision;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.SuggestedChannel;
import com.wikiaov.community.community.internal.suggestions.application.SuggestionViews.Suggestion;
import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.PageSlice;
import com.wikiaov.community.platform.QueryParameters;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ChannelSuggestionController implements ChannelSuggestionApi {
    private final ChannelSuggestions suggestions;
    private final ChannelChecks checks;
    private final SuggestedChannels channels;
    private final HttpServletRequest request;

    ChannelSuggestionController(ChannelSuggestions suggestions, ChannelChecks checks, SuggestedChannels channels,
            HttpServletRequest request) {
        this.suggestions = suggestions;
        this.checks = checks;
        this.channels = channels;
        this.request = request;
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/pages/{id}/channel-suggestions", version = "1")
    public Suggestion suggest(@PathVariable UUID id, @RequestBody ChannelWrite body) {
        return suggestions.suggest(id, checks.known(body.url()), body.note());
    }

    @Override
    @PostMapping(path = ApiPaths.ROOT + "/me/channel-nominations", version = "1")
    public Suggestion nominate(@RequestBody NominationWrite body) {
        return suggestions.nominate(body.name(), body.person(), body.country(), checks.known(body.url()),
                body.note());
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/channel-check", version = "1")
    public ChannelCheck check(@RequestParam String url) {
        QueryParameters.requireOnly(request, Set.of("url"));
        return checks.check(url);
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/me/channel-suggestions", version = "1")
    public List<Suggestion> mine() {
        return suggestions.mine();
    }

    @Override
    @GetMapping(path = ApiPaths.ADMIN + "/channel-suggestions", version = "1")
    public PageSlice<Suggestion> waiting(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "24") int size) {
        QueryParameters.requireOnly(request, Set.of("page", "size"));
        return suggestions.waiting(page, size);
    }

    @Override
    @GetMapping(path = ApiPaths.ADMIN + "/channel-suggestions/{id}/channel", version = "1")
    public SuggestedChannel channel(@PathVariable UUID id) {
        return channels.read(id);
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/channel-suggestions/{id}/decision", version = "1")
    public Suggestion decide(@PathVariable UUID id, @RequestBody Decision body) {
        return suggestions.decide(id, body);
    }
}
