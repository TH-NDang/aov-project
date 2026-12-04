package com.wikiaov.community.community.internal.translation.application;

import com.wikiaov.community.community.internal.translation.application.port.ChatTranslator;
import com.wikiaov.community.community.internal.translation.application.port.GlossarySource;
import com.wikiaov.community.community.internal.translation.domain.ChatTranslationPrompt;
import com.wikiaov.community.community.internal.translation.domain.PostLanguage;
import com.wikiaov.community.platform.ApiException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import tools.jackson.databind.json.JsonMapper;

/**
 * Translates the messages of a live chat into one language, many in one call (ADR-046). A room translates its new
 * messages once for every viewer who reads that language, so what it costs follows the chat, not the viewers. Calls
 * count against the monthly budget of post translation (ADR-037).
 */
@Service
public class ChatTranslations {
    private static final Logger LOG = LoggerFactory.getLogger(ChatTranslations.class);
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final TranslationSettings settings;
    private final TranslationStore store;
    private final ChatTranslator translator;
    private final GlossarySource glossary;

    ChatTranslations(TranslationSettings settings, TranslationStore store, ChatTranslator translator,
            GlossarySource glossary) {
        this.settings = settings;
        this.store = store;
        this.translator = translator;
        this.glossary = glossary;
    }

    /** A message to translate, by the id the chat gives it. */
    public record Line(
            String id,
            String text
    ) {
    }

    /** Whether messages can be translated now: a key is set and this month's budget is not spent. */
    public boolean enabled() {
        return settings.enabled() && store.spentThisMonth() < settings.monthlyBudgetMicros();
    }

    /** The languages the chat is translated into. */
    public List<String> locales() {
        return settings.locales();
    }

    public boolean supports(String locale) {
        return settings.locales().contains(locale);
    }

    /**
     * The messages in {@code locale}, by id. A message the model left as written, or one that needs no call (no letters,
     * or plainly in that language already), maps to an empty string.
     *
     * @throws ApiException
     *             {@code TRANSLATION_UNAVAILABLE} while translation is off, {@code TRANSLATION_FAILED} when the call
     *             failed
     */
    public Map<String, String> translate(String locale, List<Line> lines) {
        if (!supports(locale)) {
            throw new ApiException(TranslationErrorCode.TRANSLATION_UNSUPPORTED_LOCALE,
                    "Chat is translated into " + String.join(", ", settings.locales()) + ".");
        }
        var answer = new LinkedHashMap<String, String>();
        var sent = lines.stream().filter(line -> {
            boolean needed = line.text().codePoints().anyMatch(Character::isLetter)
                    && !locale.equals(PostLanguage.guess(line.text()));
            if (!needed) {
                answer.put(line.id(), "");
            }
            return needed;
        }).toList();
        if (sent.isEmpty()) {
            return answer;
        }
        if (!enabled()) {
            throw new ApiException(TranslationErrorCode.TRANSLATION_UNAVAILABLE,
                    "Translation is off or this month's budget is spent.", Map.of("reason", "disabled"));
        }

        String joined = sent.stream().map(Line::text).collect(Collectors.joining("\n"));
        String system = ChatTranslationPrompt.system(locale, glossary.glossary().lines(joined, locale, false));
        String messages = JSON.writeValueAsString(sent.stream()
                .map(line -> Map.of("id", line.id(), "text", line.text())).toList());
        ChatTranslator.Result result;
        try {
            result = translator.translate(locale, system, messages);
        } catch (ChatTranslator.Failed failure) {
            LOG.warn("Claude API chat translation failed: {}", failure.getMessage());
            throw new ApiException(TranslationErrorCode.TRANSLATION_FAILED,
                    "The chat could not be translated. Try again later.");
        }
        store.recordCall(result.inputTokens(), result.outputTokens(),
                settings.costMicros(result.inputTokens(), result.outputTokens()));

        for (var line : sent) {
            String text = result.texts().get(line.id());
            answer.put(line.id(), text == null || text.strip().equals(line.text().strip()) ? "" : text.strip());
        }
        return answer;
    }
}
