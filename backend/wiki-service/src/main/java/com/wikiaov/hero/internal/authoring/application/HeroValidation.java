package com.wikiaov.hero.internal.authoring.application;

import com.wikiaov.hero.internal.application.HeroErrorCode;
import com.wikiaov.hero.internal.domain.HeroContent.Bindings;
import com.wikiaov.hero.internal.domain.HeroContent.ImageOption;
import com.wikiaov.hero.internal.domain.HeroContent.MediaRole;
import com.wikiaov.hero.internal.domain.HeroContent.Profile;
import com.wikiaov.hero.internal.domain.HeroContent.ProfileTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Publication;
import com.wikiaov.hero.internal.domain.HeroContent.Ratings;
import com.wikiaov.hero.internal.domain.HeroContent.Skill;
import com.wikiaov.hero.internal.domain.HeroContent.SkillStateIcon;
import com.wikiaov.hero.internal.domain.HeroContent.SkillStateText;
import com.wikiaov.hero.internal.domain.HeroContent.SkillTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skills;
import com.wikiaov.hero.internal.domain.HeroContent.Skin;
import com.wikiaov.hero.internal.domain.HeroContent.SkinTranslation;
import com.wikiaov.hero.internal.domain.HeroContent.Skins;
import com.wikiaov.hero.internal.domain.HeroContent.Source;
import com.wikiaov.hero.internal.domain.HeroContent.Stat;
import com.wikiaov.hero.internal.domain.HeroContent.Stats;
import com.wikiaov.hero.internal.domain.HeroContent.Trait;
import com.wikiaov.hero.internal.domain.HeroContent.TraitTranslation;
import com.wikiaov.hero.internal.domain.HeroSection;
import com.wikiaov.hero.internal.ratings.persistence.RatingScaleRepository;
import com.wikiaov.media.MediaAssets;
import com.wikiaov.media.MediaSemanticType;
import com.wikiaov.platform.ApiException;
import com.wikiaov.platform.ApiFieldError;
import com.wikiaov.platform.PlatformErrorCode;
import jakarta.validation.Validator;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.HashSet;
import java.util.IllformedLocaleException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class HeroValidation {
    /** The stats the game shows as "number | percent". */
    private static final Set<String> PERCENT_STATS = Set.of("ARMOR", "MAGIC_DEFENSE", "ARMOR_PIERCE", "MAGIC_PIERCE");
    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);

    private final MediaAssets media;
    private final Validator validator;
    private final RatingScaleRepository scales;

    public HeroValidation(MediaAssets media, Validator validator, RatingScaleRepository scales) {
        this.media = media;
        this.validator = validator;
        this.scales = scales;
    }

    public void validate(HeroSection section, Object value) {
        if (value == null || !validator.validate(value).isEmpty()) {
            throw invalid("The hero section is incomplete or invalid.");
        }

        switch (section) {
            case PROFILE -> validateProfile((Profile) value);
            case OVERVIEW_RATINGS -> validateRatings((Ratings) value);
            case COMBAT_STATS -> validateStats((Stats) value);
            case SKILLS -> validateSkills((Skills) value);
            case SKINS -> validateSkins((Skins) value);
            case MEDIA_BINDINGS -> validateBindings((Bindings) value);
        }

        validateSources(value);
    }

    private void validateProfile(Profile profile) {
        unique(profile.translations().stream().map(ProfileTranslation::locale).toList());
        profile.translations().forEach(text -> locale(text.locale()));
    }

    private void validateRatings(Ratings ratings) {
        var range = scales.findById(ratings.scaleCode()).orElseThrow(() -> invalid("Unknown rating scale."));

        for (var rating : List.of(ratings.survivability(), ratings.attackDamage(), ratings.skillEffects(),
                ratings.difficulty())) {
            if (rating.compareTo(range.getMinValue()) < 0 || rating.compareTo(range.getMaxValue()) > 0) {
                throw invalid("Rating is outside the scale.");
            }
        }

        if (ratings.derived() && ratings.sources().isEmpty()) {
            throw invalid("Derived ratings require a source describing the method.");
        }
    }

    private void validateStats(Stats stats) {
        unique(stats.values().stream().map(Stat::statKey).toList());

        if (stats.values().stream().anyMatch(value -> value.baseValue() == null)) {
            throw invalid("A stat must have a numeric value.");
        }
        if (stats.values().stream().anyMatch(value -> value.growthPerLevel() != null
                && value.growthPerLevel().signum() < 0)) {
            throw invalid("A stat's growth per level cannot be negative.");
        }

        stats.values().stream().filter(value -> value.percentValue() != null).forEach(HeroValidation::validatePercent);
    }

    private static void validatePercent(Stat stat) {
        if (!PERCENT_STATS.contains(stat.statKey())) {
            throw invalid("The game shows no percent beside this stat.");
        }

        if (stat.baseValue() == null) {
            throw invalid("A stat percent needs the number shown before it.");
        }

        if (stat.percentValue().signum() < 0 || stat.percentValue().compareTo(ONE_HUNDRED) > 0) {
            throw invalid("A stat percent must be between 0 and 100.");
        }
    }

    private void validateSkills(Skills skills) {
        unique(skills.skills().stream().map(Skill::skillKey).toList());
        unique(skills.skills().stream().map(Skill::displayOrder).toList());

        for (var skill : skills.skills()) {
            unique(skill.translations().stream().map(SkillTranslation::locale).toList());
            skill.translations().forEach(text -> locale(text.locale()));
            skill.translations().forEach(HeroValidation::summary);

            asset(skill.iconAssetId(), MediaSemanticType.HERO_SKILL_ICON);
            stateIcons(skill);
        }

        traits(skills);
    }

    /** A trait appears once and names only skills of the same set; its detail lines use canonical locales. */
    private static void traits(Skills skills) {
        if (skills.traits() == null) {
            return;
        }

        unique(skills.traits().stream().map(Trait::code).toList());
        var keys = new HashSet<String>();
        skills.skills().forEach(skill -> keys.add(skill.skillKey()));
        for (var trait : skills.traits()) {
            unique(trait.skillKeys().stream().map(String::strip).toList());
            if (!keys.containsAll(trait.skillKeys().stream().map(String::strip).toList())) {
                throw invalid("A trait can only name skills of the same skill set.");
            }
            unique(trait.translations().stream().map(TraitTranslation::locale).toList());
            trait.translations().forEach(text -> locale(text.locale()));
        }
    }

    /**
     * A summary reads as one short paragraph and a variant condition as one line wherever they are shown, so neither
     * holds a line break.
     */
    private static void summary(SkillTranslation text) {
        if (text.summary() != null && text.summary().lines().count() > 1) {
            throw invalid("A skill summary is a single paragraph without line breaks.");
        }
        if (text.condition() != null && text.condition().lines().count() > 1) {
            throw invalid("A skill variant condition is a single line.");
        }
    }

    /**
     * Each state names a different look of the same skill, so labels and pictures never repeat, the main icon included.
     * One state at most has no picture: the one the skill is in the rest of the time.
     */
    private void stateIcons(Skill skill) {
        var labels = new HashSet<String>();
        var assets = new HashSet<UUID>();
        if (skill.iconAssetId() != null) {
            assets.add(skill.iconAssetId());
        }

        for (var icon : skill.stateIcons()) {
            if (icon.label() == null || icon.label().isBlank()) {
                throw invalid("A skill state icon needs a state name.");
            }
            if (!labels.add(icon.label().strip().toLowerCase(Locale.ROOT))) {
                throw invalid("A skill names each state once.");
            }
            if (!assets.add(icon.assetId())) {
                throw invalid(icon.assetId() == null
                        ? "Only one state of a skill keeps the skill's own icon."
                        : "A skill state icon must differ from the skill's other icons.");
            }

            stateTexts(icon);

            asset(icon.assetId(), MediaSemanticType.HERO_SKILL_ICON);
        }
    }

    private static void stateTexts(SkillStateIcon icon) {
        unique(icon.translations().stream().map(SkillStateText::locale).toList());
        for (var text : icon.translations()) {
            locale(text.locale());
            if (text.condition() == null && text.effect() == null) {
                throw invalid("A text of a skill state needs its condition or its effect.");
            }
            if (text.condition() != null && text.condition().lines().count() > 1) {
                throw invalid("The condition of a skill state is a single line.");
            }
        }
    }

    private void validateSkins(Skins skins) {
        unique(skins.skins().stream().map(Skin::skinKey).toList());
        unique(skins.skins().stream().map(Skin::displayOrder).toList());

        for (var skin : skins.skins()) {
            unique(skin.translations().stream().map(SkinTranslation::locale).toList());
            skin.translations().forEach(text -> locale(text.locale()));

            asset(skin.artAssetId(), MediaSemanticType.HERO_SKIN_ART);
            asset(skin.headAssetId(), MediaSemanticType.HERO_SKIN_ART);
            asset(skin.portraitAssetId(), MediaSemanticType.HERO_SKIN_ART);
            images(skin.images(), true);
        }
    }

    private void validateBindings(Bindings bindings) {
        bindings.bindings().forEach((role, id) -> asset(id, MediaSemanticType.valueOf("HERO_" + role.name())));
        images(bindings.images(), false);
    }

    private static void validateSources(Object value) {
        List<Source> sources = switch (value) {
            case Profile content -> content.sources();
            case Ratings content -> content.sources();
            case Stats content -> content.sources();
            case Skills content -> content.sources();
            case Skins content -> content.sources();
            case Bindings content -> content.sources();
            default -> List.of();
        };

        for (var source : sources) {
            if (source.sourceUrl() != null && !source.sourceUrl().matches("https?://[^\\s]+")) {
                throw invalid("Source URL must use HTTP or HTTPS.");
            }
        }
    }

    private void images(Map<MediaRole, List<ImageOption>> images, boolean skin) {
        images.forEach((role, options) -> {
            unique(options.stream().map(ImageOption::assetId).toList());
            options.forEach(option -> asset(option.assetId(), skin
                    ? MediaSemanticType.HERO_SKIN_ART
                    : MediaSemanticType.valueOf("HERO_" + role.name())));
        });
    }

    public void validatePublication(HeroSection section, Object value) {
        validate(section, value);

        var errors = validator.validate(value, Publication.class).stream()
                .map(v -> new ApiFieldError(section.name() + "." + v.getPropertyPath(),
                        "HERO_PUBLICATION_REQUIRED", "This field is required for publication."))
                .sorted(Comparator.comparing(ApiFieldError::path)).toList();
        if (!errors.isEmpty()) {
            throw new ApiException(HeroErrorCode.HERO_INVALID_CONTENT,
                    "Complete the required fields before publishing.", errors);
        }
    }

    private void asset(UUID id, MediaSemanticType type) {
        if (id == null) {
            return;
        }

        var ref = media.find(id).orElseThrow(
                () -> new ApiException(HeroErrorCode.HERO_INVALID_MEDIA, "The media asset does not exist."));
        if (!ref.usable() || ref.semanticType() != type) {
            throw new ApiException(HeroErrorCode.HERO_INVALID_MEDIA, "The asset is not usable for this semantic role.");
        }
    }

    public static void locale(String value) {
        try {
            var locale = new Locale.Builder().setLanguageTag(value).build();
            if (locale.getLanguage().isEmpty() || !locale.toLanguageTag().equals(value)) {
                throw invalid("Use a canonical BCP 47 locale.");
            }
        } catch (IllformedLocaleException e) {
            throw invalid("Use a canonical BCP 47 locale.");
        }
    }

    private static void unique(List<?> keys) {
        if (new HashSet<>(keys).size() != keys.size()) {
            throw invalid("Section keys, locales and display orders must be unique.");
        }
    }

    public static ApiException invalid(String detail) {
        return new ApiException(HeroErrorCode.HERO_INVALID_CONTENT, detail);
    }

    /** A query parameter outside its pattern or bounds (03 section 46), not invalid content. */
    public static ApiException badQuery(String detail) {
        return new ApiException(PlatformErrorCode.INVALID_QUERY_PARAMETER, detail);
    }

    /** Page and size bounds live on the {@code *Api}; this guards the offset of a very late page only. */
    public static void requireReachableOffset(int page, int size) {
        if ((long) page * size > Integer.MAX_VALUE) {
            throw badQuery("The page is beyond the last possible entry.");
        }
    }
}
