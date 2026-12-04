package com.wikiaov.community.tournament.internal.web;

import com.wikiaov.community.platform.ApiPaths;
import com.wikiaov.community.platform.QueryParameters;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadingView;
import com.wikiaov.community.tournament.internal.imagereading.application.ImageReadings;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ImageReadingController implements ImageReadingApi {
    /** Read from the body at most; the service refuses anything over its own, smaller limit. */
    private static final int MAX_BODY_BYTES = 16 * 1024 * 1024;

    private final ImageReadings readings;

    public ImageReadingController(ImageReadings readings) {
        this.readings = readings;
    }

    @Override
    @PostMapping(path = ApiPaths.ADMIN + "/image-readings", version = "1", consumes = {MediaType.IMAGE_PNG_VALUE,
            MediaType.IMAGE_JPEG_VALUE, "image/webp"})
    public ImageReadingView read(@RequestParam(defaultValue = "VN") String region,
            @RequestParam(defaultValue = "vi-VN") String locale, @RequestParam(required = false) UUID seasonId,
            @RequestParam(required = false) UUID patchVariantId,
            @RequestParam(defaultValue = "false") boolean includeUnscoped,
            @RequestParam(defaultValue = "false") boolean text,
            @RequestParam(required = false) @Nullable List<UUID> teams,
            @RequestParam(required = false) @Nullable List<UUID> players, HttpServletRequest request)
            throws IOException {
        QueryParameters.requireOnly(request, Set.of("region", "locale", "seasonId", "patchVariantId",
                "includeUnscoped", "text", "teams", "players"));
        // The picture is read with a cap, so an oversized body never fills the memory.
        byte[] image = request.getInputStream().readNBytes(MAX_BODY_BYTES + 1);
        return readings.read(image, region, locale, seasonId, patchVariantId, includeUnscoped, text,
                teams == null ? List.of() : teams, players == null ? List.of() : players);
    }
}
