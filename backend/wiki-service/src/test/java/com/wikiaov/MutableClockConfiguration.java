package com.wikiaov;

import java.time.Instant;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/**
 * The application clock as a {@link MutableClock} that starts at {@link #START}, for Spring tests whose data is dated
 * relative to it, such as the patch releases of {@code HeroAuthoringFixture}. Tests move it through the bean.
 */
@TestConfiguration(proxyBeanMethods = false)
public class MutableClockConfiguration {
    public static final Instant START = Instant.parse("2026-10-15T00:00:00Z");

    @Bean
    @Primary
    MutableClock mutableClock() {
        return new MutableClock(START);
    }
}
