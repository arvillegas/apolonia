# =============================================================================
# Apolonia Backend — Multi-stage Dockerfile (Java 17 + Spring Boot 3.5.7)
# Compatible con Docker Compose, Render, Railway, Fly.io y Cloud Run
# =============================================================================

# --- Stage 1: Build JAR ---
FROM maven:3.9.9-eclipse-temurin-17-alpine AS builder
WORKDIR /build

# Cache Maven dependencies first
COPY pom.xml .
RUN mvn -B -q dependency:go-offline

COPY src ./src
RUN mvn -B clean package -DskipTests

# --- Stage 2: Runtime JRE ---
FROM eclipse-temurin:17-jre-alpine AS runtime
WORKDIR /app

# Fuentes básicas para OpenHTMLtoPDF (recetas y consentimientos PDF con acentos) y curl para healthcheck
RUN apk add --no-cache fontconfig ttf-dejavu curl tzdata \
    && addgroup -S apolonia \
    && adduser -S -G apolonia apolonia \
    && mkdir -p /app/uploads \
    && chown -R apolonia:apolonia /app

COPY --from=builder --chown=apolonia:apolonia /build/target/*.jar /app/app.jar

USER apolonia

ENV PORT=8080 \
    UPLOADS_DIR=/app/uploads \
    JAVA_OPTS="-XX:MaxRAMPercentage=75.0 -Dfile.encoding=UTF-8"

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD curl -fsS "http://localhost:${PORT:-8080}/api/health" >/dev/null || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
