package app.lector.writing;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.core.io.ClassPathResource;

public final class PromptBank {

    public static final List<String> LEVELS = List.of("A1", "A2", "B1", "B2", "C1");

    public record Prompt(String id, String level, String skill, String name, String situation) {}

    public record Skill(String level, String key, String name, String about, String check, String structure) {}

    private final List<Skill> skills;
    private final Map<String, Prompt> prompts;

    private PromptBank(List<Skill> skills, Map<String, Prompt> prompts) {
        this.skills = List.copyOf(skills);
        this.prompts = prompts;
    }

    public static PromptBank load() {
        List<Skill> skills = new ArrayList<>();
        for (String[] f : rows("writing/skills.txt", 6)) {
            skills.add(new Skill(f[0], f[1], f[2], f[3], f[4], f.length > 5 ? f[5] : null));
        }
        Map<String, Prompt> prompts = new LinkedHashMap<>();
        for (String level : LEVELS) {
            for (String[] f : rows("writing/topics-" + level.toLowerCase() + ".txt", 5)) {
                prompts.put(f[2], new Prompt(f[2], f[0], f[1], f[3], f[4]));
            }
        }
        return new PromptBank(skills, prompts);
    }

    public List<Skill> skills(String level) {
        return skills.stream().filter(s -> s.level().equals(level)).toList();
    }

    public Optional<Skill> skill(String level, String key) {
        return skills.stream().filter(s -> s.level().equals(level) && s.key().equals(key)).findFirst();
    }

    public List<Prompt> topics(String level, String skill) {
        return prompts.values().stream().filter(p -> p.level().equals(level) && p.skill().equals(skill)).toList();
    }

    public Optional<Prompt> prompt(String id) {
        return Optional.ofNullable(id == null ? null : prompts.get(id));
    }

    private static List<String[]> rows(String resource, int fields) {
        List<String[]> out = new ArrayList<>();
        try (InputStream in = new ClassPathResource(resource).getInputStream()) {
            for (String line : new String(in.readAllBytes(), StandardCharsets.UTF_8).split("\\R")) {
                if (!line.isBlank() && !line.startsWith("#")) {
                    out.add(line.split("\\|", fields));
                }
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return out;
    }
}
