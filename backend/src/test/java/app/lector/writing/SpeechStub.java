package app.lector.writing;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public final class SpeechStub implements AutoCloseable {

    public record Request(String key, String format, String body) {}

    static final byte[] MP3 = "ID3-fake-mp3".getBytes(StandardCharsets.US_ASCII);

    private final HttpServer server;
    private final List<Request> requests = Collections.synchronizedList(new ArrayList<>());
    private final AtomicInteger failFrom = new AtomicInteger(Integer.MAX_VALUE);

    public SpeechStub() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/cognitiveservices/v1", this::handle);
        server.setExecutor(Executors.newCachedThreadPool());
        server.start();
    }

    public String baseUrl() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    public List<Request> requests() {
        synchronized (requests) {
            return List.copyOf(requests);
        }
    }

    public void failFromRequest(int n) {
        failFrom.set(n);
    }

    public void reset() {
        requests.clear();
        failFrom.set(Integer.MAX_VALUE);
    }

    @Override
    public void close() {
        server.stop(0);
    }

    private void handle(HttpExchange ex) throws IOException {
        String body = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
        requests.add(new Request(ex.getRequestHeaders().getFirst("Ocp-Apim-Subscription-Key"),
                ex.getRequestHeaders().getFirst("X-Microsoft-OutputFormat"), body));
        boolean fail = requests.size() >= failFrom.get();
        byte[] reply = fail ? "{\"error\":\"boom\"}".getBytes(StandardCharsets.UTF_8) : MP3;
        ex.getResponseHeaders().add("Content-Type", fail ? "application/json" : "audio/mpeg");
        ex.sendResponseHeaders(fail ? 500 : 200, reply.length);
        try (OutputStream out = ex.getResponseBody()) {
            out.write(reply);
        }
    }
}
