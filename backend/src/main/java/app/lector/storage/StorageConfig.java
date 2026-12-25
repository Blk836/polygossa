package app.lector.storage;

import app.lector.config.AppProperties;
import java.nio.file.Path;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class StorageConfig {

    @Bean
    FileStore fileStore(AppProperties props) {
        return new LocalFileStore(Path.of(props.storage().dir()));
    }
}
