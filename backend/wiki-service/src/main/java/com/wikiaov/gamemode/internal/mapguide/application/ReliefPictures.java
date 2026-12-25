package com.wikiaov.gamemode.internal.mapguide.application;

import com.wikiaov.gamemode.internal.application.GameModeErrorCode;
import com.wikiaov.media.MediaFiles;
import com.wikiaov.platform.ApiException;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * The pictures a published map lays over its ground, read from storage. Only those: the site's own address is not a
 * second way to every image. Kept out of {@link MapGuides} so no transaction stays open while storage answers.
 */
@Component
public class ReliefPictures {
    private final MapGuides maps;

    private final MediaFiles files;

    public ReliefPictures(MapGuides maps, MediaFiles files) {
        this.maps = maps;
        this.files = files;
    }

    public MediaFiles.File read(String modeCode, UUID assetId) {
        maps.requireReliefPicture(modeCode, assetId);
        return files.read(assetId).orElseThrow(() -> new ApiException(GameModeErrorCode.GAME_MODE_MAP_NOT_FOUND,
                "The picture is not available."));
    }
}
