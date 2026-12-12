package com.wikiaov.media.internal.copies.application;

import com.wikiaov.media.internal.asset.persistence.entity.MediaAssetVersion;
import com.wikiaov.media.internal.domain.model.MediaObjectKeys;
import com.wikiaov.media.internal.query.application.MediaUrls;
import java.util.Arrays;
import java.util.List;
import java.util.TreeSet;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

/** Keys and public URLs of the copies of a version (ADR-055), for deleting them with the version. */
@Component
@EnableConfigurationProperties(SizedCopyProperties.class)
public class SizedCopyFiles {

    private final SizedCopyProperties properties;
    private final MediaUrls urls;

    SizedCopyFiles(SizedCopyProperties properties, MediaUrls urls) {
        this.properties = properties;
        this.urls = urls;
    }

    /** The configured widths and any other width recorded on the version, so no copy outlives it. */
    public List<String> keys(MediaAssetVersion version) {
        var widths = new TreeSet<>(properties.widths());
        if (version.getCopyWidths() != null) {
            Arrays.stream(version.getCopyWidths().split(",")).map(String::trim).filter(width -> !width.isEmpty())
                    .map(Integer::valueOf).forEach(widths::add);
        }

        return widths.stream().map(width -> MediaObjectKeys.sizedCopy(version.getObjectKey(), width)).toList();
    }

    public List<String> publicUrls(MediaAssetVersion version) {
        return keys(version).stream().map(urls::publicUrl).toList();
    }
}
