package com.muluctech.consultorio.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class FileStorageServiceTest {

    @Test
    void storesAndLoadsFromLocalDiskWhenR2IsNotConfigured(@TempDir Path tempDir) throws Exception {
        FileStorageService storage = new FileStorageService(tempDir.toString(), "", "", "", "");
        assertFalse(storage.isR2Enabled());

        byte[] payload = "foto-clinica-prueba".getBytes(StandardCharsets.UTF_8);
        String savedPath = storage.store("EXP-2026-0101", "test.jpg", payload, "image/jpeg");

        assertFalse(savedPath.startsWith(FileStorageService.R2_SCHEME));
        Optional<Resource> loaded = storage.load(savedPath);
        assertTrue(loaded.isPresent());
        assertArrayEquals(payload, loaded.get().getContentAsByteArray());

        assertTrue(storage.load(tempDir.resolve("missing.jpg").toString()).isEmpty());
        assertTrue(storage.load("r2://EXP-2026-0101/missing.jpg").isEmpty());
    }

    @Test
    void normalizesCloudflareR2EndpointWithOrWithoutTrailingSlashAndBucket() {
        assertEquals(
                "https://abc123.r2.cloudflarestorage.com",
                FileStorageService.normalizeR2Endpoint("https://abc123.r2.cloudflarestorage.com/", "apolonia-archivos")
        );
        assertEquals(
                "https://abc123.r2.cloudflarestorage.com",
                FileStorageService.normalizeR2Endpoint("https://abc123.r2.cloudflarestorage.com/apolonia-archivos/", "apolonia-archivos")
        );
        assertEquals(
                "https://abc123.r2.cloudflarestorage.com",
                FileStorageService.normalizeR2Endpoint("  https://abc123.r2.cloudflarestorage.com/apolonia-archivos  ", "apolonia-archivos")
        );
    }
}
