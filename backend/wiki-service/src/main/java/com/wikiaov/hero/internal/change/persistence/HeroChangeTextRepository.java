package com.wikiaov.hero.internal.change.persistence;

import com.wikiaov.hero.internal.change.persistence.entity.HeroChangeText;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface HeroChangeTextRepository extends JpaRepository<HeroChangeText, HeroChangeText.Key> {
    List<HeroChangeText> findByLocaleInAndDigestIn(Collection<String> locales, Collection<String> digests);
}
