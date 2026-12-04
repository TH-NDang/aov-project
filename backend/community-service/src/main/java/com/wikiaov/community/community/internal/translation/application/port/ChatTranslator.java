package com.wikiaov.community.community.internal.translation.application.port;

import java.util.Map;
import org.jspecify.annotations.Nullable;

/** The model that translates the messages of a live chat, many in one call (ADR-046). */
public interface ChatTranslator {
    /**
     * One call.
     *
     * @param target
     *            the language to write in; the answer's schema allows only this one
     * @param system
     *            the rules and the glossary of the messages
     * @param messages
     *            the messages as a JSON array of {@code {id, text}}
     */
    Result translate(String target, String system, String messages);

    /**
     * @param texts
     *            each message's translation by its id; a message already in the target language comes back as written
     */
    record Result(
            Map<String, String> texts,
            String model,
            long inputTokens,
            long outputTokens
    ) {
        public Result {
            texts = Map.copyOf(texts);
        }
    }

    /** The API could not be reached, refused the call or answered something that does not fit the schema. */
    class Failed extends RuntimeException {
        public Failed(String message, @Nullable Throwable cause) {
            super(message, cause);
        }
    }
}
