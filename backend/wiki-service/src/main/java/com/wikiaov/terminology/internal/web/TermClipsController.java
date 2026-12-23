package com.wikiaov.terminology.internal.web;

import com.wikiaov.platform.ApiPaths;
import com.wikiaov.platform.PublicResponses;
import com.wikiaov.platform.QueryParameters;
import com.wikiaov.terminology.internal.clip.application.SaveTermClipCommand;
import com.wikiaov.terminology.internal.clip.application.TermClipView;
import com.wikiaov.terminology.internal.clip.application.TermClips;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.WebRequest;
import tools.jackson.databind.json.JsonMapper;

@RestController
public class TermClipsController implements TermClipsApi {
    private static final String CLIP = ApiPaths.ADMIN + "/reference-terms/{referenceKey}/clip";

    private final TermClips clips;
    private final JsonMapper json;

    public TermClipsController(TermClips clips, JsonMapper json) {
        this.clips = clips;
        this.json = json;
    }

    @Override
    @GetMapping(path = ApiPaths.ROOT + "/term-clips", version = "1")
    public ResponseEntity<TermClipView.Glossary> glossary(HttpServletRequest request, WebRequest web) {
        QueryParameters.requireOnly(request, Set.of());
        return PublicResponses.current(clips.glossary(), web, json);
    }

    @Override
    @PutMapping(path = CLIP, version = "1")
    public TermClipView save(@PathVariable String referenceKey, @RequestBody SaveTermClipCommand body) {
        return clips.save(referenceKey, body);
    }

    @Override
    @DeleteMapping(path = CLIP, version = "1")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable String referenceKey, @RequestParam long expectedVersion) {
        clips.remove(referenceKey, expectedVersion);
    }
}
