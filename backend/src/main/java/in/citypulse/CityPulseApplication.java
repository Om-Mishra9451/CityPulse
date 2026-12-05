package in.citypulse;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.annotation.EnableCaching;

@SpringBootApplication
@EnableCaching
public class CityPulseApplication {
    public static void main(String[] args) {
        SpringApplication.run(CityPulseApplication.class, args);
    }
}
