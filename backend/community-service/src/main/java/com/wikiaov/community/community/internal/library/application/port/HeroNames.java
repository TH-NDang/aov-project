package com.wikiaov.community.community.internal.library.application.port;

import com.wikiaov.community.community.internal.library.domain.TitleReading.HeroName;
import java.util.List;
import java.util.Optional;

/** The heroes the Wiki publishes, with every name a title may call them by. */
public interface HeroNames {
    /** Empty when the Wiki cannot be read now; the caller tries again later rather than tag without names. */
    Optional<List<HeroName>> heroes();
}
