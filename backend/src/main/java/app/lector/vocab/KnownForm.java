package app.lector.vocab;

import app.lector.token.Language;
import java.time.Instant;

public record KnownForm(Language language, String term, String lemma, Instant knownAt) {}
