package com.wikiaov;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.lang.reflect.Constructor;
import java.lang.reflect.Method;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;

/**
 * The startup fill of every catalog's public slugs. Each listener is internal to its module, so they are reached by
 * name; each takes its module's slug service and calls its {@code ensureMissingForAll}.
 */
class SlugStartupFillsTest {
    @ParameterizedTest
    @ValueSource(strings = {"hero.internal.slug.application.HeroSlugStartupFill",
            "item.internal.slug.application.ItemSlugStartupFill",
            "arcana.internal.slug.application.ArcanaSlugStartupFill",
            "spell.internal.slug.application.SpellSlugStartupFill",
            "enchantment.internal.slug.application.EnchantmentSlugStartupFill",
            "gamemode.internal.slug.application.GameModeSlugStartupFill",
            "terminology.internal.slug.application.TermSlugStartupFill"})
    void fillsEveryMissingSlugOnceTheServiceIsReadyAndAFailureNeverStopsIt(String name) throws Exception {
        Class<?> type = Class.forName("com.wikiaov." + name);
        Constructor<?> constructor = type.getDeclaredConstructors()[0];
        constructor.setAccessible(true);
        Class<?> serviceType = constructor.getParameterTypes()[0];
        Method ensureMissingForAll = serviceType.getMethod("ensureMissingForAll");
        Method fill = type.getMethod("fill");
        fill.setAccessible(true);

        Object service = mock(serviceType);
        when(ensureMissingForAll.invoke(service)).thenReturn(3);
        fill.invoke(constructor.newInstance(service));

        ensureMissingForAll.invoke(verify(service));
        assertThat(fill.getAnnotation(EventListener.class).value()).containsExactly(ApplicationReadyEvent.class);

        Object failing = mock(serviceType);
        when(ensureMissingForAll.invoke(failing)).thenThrow(new IllegalStateException("The slug table is locked."));
        Object startup = constructor.newInstance(failing);
        assertThatCode(() -> fill.invoke(startup)).doesNotThrowAnyException();
    }
}
