package com.muluctech.consultorio.service;

import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;

/**
 * Almacenamiento híbrido para archivos clínicos (fotos intraorales, radiografías, PDFs):
 * - Si R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY y R2_SECRET_KEY están definidos -> usa Cloudflare R2 (persistente en la nube).
 * - Si no están definidos -> usa el directorio local `app.storage.uploads-dir` (desarrollo local o VPS con volumen).
 */
@Service
public class FileStorageService {

    private static final Logger log = LoggerFactory.getLogger(FileStorageService.class);
    public static final String R2_SCHEME = "r2://";

    private final Path uploadsRoot;
    private final String r2Bucket;
    private final S3Client s3Client;

    public FileStorageService(
            @Value("${app.storage.uploads-dir:./uploads}") String uploadsDir,
            @Value("${app.storage.r2.endpoint:}") String r2Endpoint,
            @Value("${app.storage.r2.bucket:}") String r2Bucket,
            @Value("${app.storage.r2.access-key:}") String r2AccessKey,
            @Value("${app.storage.r2.secret-key:}") String r2SecretKey) {
        this.uploadsRoot = Path.of(uploadsDir).toAbsolutePath().normalize();
        this.r2Bucket = r2Bucket != null ? r2Bucket.trim() : "";

        boolean hasAllR2Vars = !isBlank(r2Endpoint) && !isBlank(this.r2Bucket)
                && !isBlank(r2AccessKey) && !isBlank(r2SecretKey);

        if (hasAllR2Vars) {
            String normalizedEndpoint = normalizeR2Endpoint(r2Endpoint, this.r2Bucket);
            this.s3Client = S3Client.builder()
                    .endpointOverride(URI.create(normalizedEndpoint))
                    .region(Region.of("auto"))
                    .credentialsProvider(StaticCredentialsProvider.create(
                            AwsBasicCredentials.create(r2AccessKey.trim(), r2SecretKey.trim())
                    ))
                    .serviceConfiguration(S3Configuration.builder()
                            .pathStyleAccessEnabled(true)
                            .chunkedEncodingEnabled(false)
                            .build())
                    .build();
            log.info("Almacenamiento de archivos clínicos activo: Cloudflare R2 (bucket='{}', endpoint='{}')",
                    this.r2Bucket, normalizedEndpoint);
        } else {
            this.s3Client = null;
            log.info("Almacenamiento de archivos clínicos activo: Disco local ('{}')", this.uploadsRoot);
        }
    }

    public boolean isR2Enabled() {
        return s3Client != null;
    }

    /**
     * Normaliza el endpoint S3 de Cloudflare R2 removiendo barras finales y, si el usuario pegó
     * el endpoint con el nombre del bucket al final (ej. https://<id>.r2.cloudflarestorage.com/apolonia-archivos),
     * lo limpia automáticamente para evitar errores de firma S3.
     */
    static String normalizeR2Endpoint(String rawEndpoint, String bucket) {
        String clean = rawEndpoint.trim();
        while (clean.endsWith("/")) {
            clean = clean.substring(0, clean.length() - 1);
        }
        if (!isBlank(bucket)) {
            String suffix = "/" + bucket.trim();
            if (clean.endsWith(suffix)) {
                clean = clean.substring(0, clean.length() - suffix.length());
            }
        }
        return clean;
    }

    public String store(String patientExpediente, String storedFileName, byte[] bytes, String mimeType) {
        String safeFolder = (patientExpediente == null || patientExpediente.isBlank())
                ? "general"
                : patientExpediente.replaceAll("[^a-zA-Z0-9._-]", "_");

        if (s3Client != null) {
            String objectKey = safeFolder + "/" + storedFileName;
            try {
                PutObjectRequest putReq = PutObjectRequest.builder()
                        .bucket(r2Bucket)
                        .key(objectKey)
                        .contentType(mimeType)
                        .contentLength((long) bytes.length)
                        .build();
                s3Client.putObject(putReq, RequestBody.fromBytes(bytes));
                return R2_SCHEME + objectKey;
            } catch (S3Exception e) {
                throw new IllegalStateException(
                        "No se pudo subir el archivo a Cloudflare R2: " + e.awsErrorDetails().errorMessage(), e
                );
            } catch (Exception e) {
                throw new IllegalStateException("No se pudo subir el archivo a Cloudflare R2: " + e.getMessage(), e);
            }
        }

        try {
            Path patientDir = uploadsRoot.resolve(safeFolder);
            Files.createDirectories(patientDir);
            Path target = patientDir.resolve(storedFileName);
            Files.write(target, bytes);
            return target.toString();
        } catch (IOException e) {
            throw new IllegalStateException("No se pudo guardar el archivo en disco: " + e.getMessage(), e);
        }
    }

    public Optional<Resource> load(String rutaAlmacenamiento) {
        if (isBlank(rutaAlmacenamiento)) {
            return Optional.empty();
        }

        if (rutaAlmacenamiento.startsWith(R2_SCHEME)) {
            if (s3Client == null) {
                log.warn("Archivo '{}' almacenado en R2 pero las credenciales R2 no están configuradas.", rutaAlmacenamiento);
                return Optional.empty();
            }
            String objectKey = rutaAlmacenamiento.substring(R2_SCHEME.length());
            try {
                byte[] data = s3Client.getObjectAsBytes(
                        GetObjectRequest.builder()
                                .bucket(r2Bucket)
                                .key(objectKey)
                                .build()
                ).asByteArray();
                return Optional.of(new ByteArrayResource(data));
            } catch (NoSuchKeyException e) {
                return Optional.empty();
            } catch (S3Exception e) {
                if (e.statusCode() == 404) {
                    return Optional.empty();
                }
                throw new IllegalStateException(
                        "Error al descargar el archivo desde Cloudflare R2: " + e.awsErrorDetails().errorMessage(), e
                );
            }
        }

        Path path = Path.of(rutaAlmacenamiento);
        if (!Files.exists(path)) {
            return Optional.empty();
        }
        return Optional.of(new FileSystemResource(path));
    }

    @PreDestroy
    public void close() {
        if (s3Client != null) {
            try {
                s3Client.close();
            } catch (Exception ignored) {
                // ignore
            }
        }
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
