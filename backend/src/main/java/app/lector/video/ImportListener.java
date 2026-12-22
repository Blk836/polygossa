package app.lector.video;

@FunctionalInterface
public interface ImportListener {

    ImportListener NONE = (step, videoSeconds) -> {};

    void on(ImportStep step, Integer videoSeconds);
}
