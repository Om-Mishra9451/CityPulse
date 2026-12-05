package in.citypulse.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private static class WindowCounter {
        long windowEpochMinute;
        AtomicInteger count = new AtomicInteger(0);
    }

    private final int requestsPerMinute;
    private final Map<String, WindowCounter> counters = new ConcurrentHashMap<>();

    public RateLimitFilter(@Value("${citypulse.rate-limit.requests-per-minute:120}") int requestsPerMinute) {
        this.requestsPerMinute = requestsPerMinute;
    }

    @Override
    protected void doFilterInternal(
        HttpServletRequest request,
        HttpServletResponse response,
        FilterChain filterChain
    ) throws ServletException, IOException {
        String path = request.getRequestURI();
        if (!path.startsWith("/api/")) {
            filterChain.doFilter(request, response);
            return;
        }
        String clientIp = request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
        long currentMinute = Instant.now().getEpochSecond() / 60;
        WindowCounter counter = counters.compute(clientIp, (k, existing) -> {
            if (existing == null || existing.windowEpochMinute != currentMinute) {
                WindowCounter fresh = new WindowCounter();
                fresh.windowEpochMinute = currentMinute;
                return fresh;
            }
            return existing;
        });

        int currentCount = counter.count.incrementAndGet();
        response.setHeader("X-RateLimit-Limit", String.valueOf(requestsPerMinute));
        response.setHeader("X-RateLimit-Remaining", String.valueOf(Math.max(0, requestsPerMinute - currentCount)));

        if (currentCount > requestsPerMinute) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType("application/json");
            response.getWriter().write("{\"error\":\"Rate limit exceeded. Please retry shortly.\"}");
            return;
        }
        filterChain.doFilter(request, response);
    }
}
