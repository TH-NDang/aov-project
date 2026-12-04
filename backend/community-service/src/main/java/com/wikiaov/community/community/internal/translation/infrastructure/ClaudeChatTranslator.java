package com.wikiaov.community.community.internal.translation.infrastructure;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.JsonValue;
import com.anthropic.errors.AnthropicException;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.models.messages.JsonOutputFormat;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.OutputConfig;
import com.anthropic.models.messages.StopReason;
import com.wikiaov.community.community.internal.translation.application.TranslationSettings;
import com.wikiaov.community.community.internal.translation.application.port.ChatTranslator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * Translates the messages of a live chat with the Claude API (ADR-046), the way posts are translated (ADR-037): the
 * answer is held to a JSON schema whose target language allows one value.
 */
@Component
class ClaudeChatTranslator implements ChatTranslator, DisposableBean {
    private static final JsonMapper JSON = JsonMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES).build();
    /** Messages are short: a batch of forty fits well within this, and low effort keeps the chat close to live. */
    private static final int OUTPUT_TOKENS = 6000;
    private static final String EFFORT = "low";

    private final TranslationSettings settings;
    private final @Nullable AnthropicClient client;

    ClaudeChatTranslator(TranslationSettings settings) {
        this.settings = settings;
        this.client = settings.enabled()
                ? AnthropicOkHttpClient.builder().apiKey(settings.apiKey()).timeout(settings.timeout())
                        .maxRetries(1).build()
                : null;
    }

    @Override
    public Result translate(String target, String system, String messages) {
        if (client == null) {
            throw new Failed("No Claude API key is set.", null);
        }
        var request = MessageCreateParams.builder().model(settings.model()).maxTokens(OUTPUT_TOKENS).system(system)
                .outputConfig(OutputConfig.builder().effort(OutputConfig.Effort.of(EFFORT))
                        .format(JsonOutputFormat.builder().schema(schema(target)).build()).build())
                .addUserMessage(messages).build();

        Message message;
        try {
            message = client.messages().create(request);
        } catch (AnthropicServiceException failure) {
            throw new Failed("The Claude API answered " + failure.statusCode() + ".", failure);
        } catch (AnthropicException failure) {
            throw new Failed("The Claude API could not be reached: " + failure.getClass().getSimpleName() + ".",
                    failure);
        }
        var stop = message.stopReason().orElse(null);
        if (StopReason.REFUSAL.equals(stop) || StopReason.MAX_TOKENS.equals(stop)) {
            throw new Failed("The Claude API stopped with " + stop + ".", null);
        }
        String raw = message.content().stream().flatMap(block -> block.text().stream())
                .map(block -> block.text()).collect(Collectors.joining());
        return new Result(parse(raw, target), message.model().asString(), message.usage().inputTokens(),
                message.usage().outputTokens());
    }

    /** The translations by message id, the first one of an id kept. */
    static Map<String, String> parse(String raw, String target) {
        Answer answer;
        try {
            answer = JSON.readValue(raw, Answer.class);
        } catch (JacksonException failure) {
            throw new Failed("The answer is not the expected JSON.", failure);
        }
        if (answer == null || !target.equals(answer.targetLanguage()) || answer.messages() == null) {
            throw new Failed("The answer does not fit the schema.", null);
        }
        var texts = new LinkedHashMap<String, String>();
        for (var line : answer.messages()) {
            if (line != null && line.id() != null && line.text() != null) {
                texts.putIfAbsent(line.id(), line.text());
            }
        }
        return texts;
    }

    static Map<String, Object> schemaMap(String target) {
        Map<String, Object> line = ClaudePostTranslator.object(
                Map.of("id", Map.of("type", "string"), "text", Map.of("type", "string")), List.of("id", "text"));
        return ClaudePostTranslator.object(Map.of(
                "targetLanguage", Map.of("type", "string", "enum", List.of(target)),
                "messages", Map.of("type", "array", "items", line)),
                List.of("targetLanguage", "messages"));
    }

    static JsonOutputFormat.Schema schema(String target) {
        var schema = JsonOutputFormat.Schema.builder();
        schemaMap(target).forEach((key, value) -> schema.putAdditionalProperty(key, JsonValue.from(value)));
        return schema.build();
    }

    @Override
    public void destroy() {
        if (client != null) {
            client.close();
        }
    }

    record Answer(
            String targetLanguage,
            @Nullable List<Line> messages
    ) {
    }

    record Line(
            String id,
            String text
    ) {
    }
}
