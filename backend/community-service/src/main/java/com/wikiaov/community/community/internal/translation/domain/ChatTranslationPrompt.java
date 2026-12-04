package com.wikiaov.community.community.internal.translation.domain;

import java.util.List;
import java.util.stream.Collectors;

/** The words sent to the model for the messages of a live chat (ADR-046); the rules of posts, made short. */
public final class ChatTranslationPrompt {
    private ChatTranslationPrompt() {
    }

    public static String system(String target, List<Glossary.Line> lines) {
        String language = TranslationLanguages.name(target);
        var prompt = new StringBuilder();
        prompt.append("""
                You translate the live chat of an Arena of Valor (Vietnamese: Liên Quân Mobile, Thai: RoV) esports \
                broadcast. Viewers write short, fast messages; translate them the way %1$s-speaking viewers would \
                write them, not word for word.

                Rules
                1. Answer one entry for every message, with its id, in %1$s only. A message already in %1$s, or with \
                nothing to translate (emoji, names, numbers, "gg"), comes back exactly as written.
                2. Game terms: when a glossary entry below matches, use its %1$s term exactly. Otherwise use the word \
                %1$s-speaking players use, or keep the source word when unsure.
                3. Keep unchanged: names of players, teams, casters and heroes, @mentions, URLs, emoji and laughter \
                such as kkk or 555.
                4. Keep the tone, the slang level and the length. Do not explain, soften or add anything.
                5. Each message stands alone: never merge, split or reorder messages.
                """.formatted(language));
        prompt.append("\nGlossary (source -> ").append(language).append(")\n");
        if (lines.isEmpty()) {
            prompt.append("(none)\n");
        } else {
            prompt.append(lines.stream().map(line -> line.source() + " -> " + line.target())
                    .collect(Collectors.joining("\n"))).append('\n');
        }
        return prompt.toString();
    }
}
