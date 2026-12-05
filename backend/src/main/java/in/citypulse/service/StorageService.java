package in.citypulse.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import java.util.UUID;

@Service
public class StorageService {
    private static final Set<String> ALLOWED_TYPES = Set.of("image/jpeg", "image/png", "image/webp");
    private static final long MAX_BYTES = 10 * 1024 * 1024;

    private final Path uploadRoot;
    private final String publicBaseUrl;

    public StorageService(
        @Value("${citypulse.storage.upload-dir:./uploads}") String uploadDir,
        @Value("${citypulse.storage.public-base-url:http://localhost:8080/uploads}") String publicBaseUrl
    ) throws IOException {
        this.uploadRoot = Path.of(uploadDir).toAbsolutePath().normalize();
        Files.createDirectories(this.uploadRoot);
        this.publicBaseUrl = publicBaseUrl.replaceAll("/$", "");
    }

    public record StoredFile(String storageKey, String publicUrl, String contentType, long sizeBytes) {}

    public StoredFile storeImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Uploaded image file cannot be empty.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new IllegalArgumentException("Image exceeds maximum allowed size of 10 MB.");
        }
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase() : "";
        if (!ALLOWED_TYPES.contains(contentType)) {
            throw new IllegalArgumentException("Unsupported image type. Allowed: JPEG, PNG, WebP.");
        }

        String ext = switch (contentType) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            default -> ".jpg";
        };
        String storageKey = UUID.randomUUID() + ext;
        Path target = uploadRoot.resolve(storageKey).normalize();
        if (!target.startsWith(uploadRoot)) {
            throw new IllegalArgumentException("Invalid storage path.");
        }
        try {
            byte[] bytes = file.getBytes();
            if (!hasValidImageSignature(bytes)) {
                throw new IllegalArgumentException("File content does not match a valid image signature.");
            }
            Files.write(target, bytes);
            return new StoredFile(storageKey, publicBaseUrl + "/" + storageKey, contentType, bytes.length);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to persist uploaded image", e);
        }
    }

    private boolean hasValidImageSignature(byte[] b) {
        if (b.length < 4) return false;
        // JPEG: FF D8 FF
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return true;
        // PNG: 89 50 4E 47
        if ((b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) return true;
        // RIFF WEBP
        return b.length >= 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
            && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P';
    }
}
