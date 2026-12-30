plugins {
    java
    checkstyle
    id("info.solidsoft.pitest") version "1.19.0"
    id("org.springframework.boot") version "4.1.1"
    id("io.spring.dependency-management") version "1.1.7"
}

group = "app.lector"
version = "0.1.0"

repositories {
    mavenCentral()
}

tasks.withType<JavaCompile> {
    options.release = 21
    options.compilerArgs.add("-parameters")
}

dependencies {
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.springframework.boot:spring-boot-starter-security")
    implementation("org.springframework.boot:spring-boot-starter-oauth2-resource-server")
    implementation("org.springframework.boot:spring-boot-starter-data-jpa")
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.springframework.boot:spring-boot-starter-cache")
    implementation("org.springframework.boot:spring-boot-starter-actuator")
    implementation("org.springframework.boot:spring-boot-starter-restclient")
    implementation("org.springframework.boot:spring-boot-starter-flyway")
    runtimeOnly("org.flywaydb:flyway-database-postgresql")
    implementation("io.jsonwebtoken:jjwt-api:0.13.0")
    runtimeOnly("io.jsonwebtoken:jjwt-impl:0.13.0")
    runtimeOnly("io.jsonwebtoken:jjwt-jackson:0.13.0")

    implementation("org.jsoup:jsoup:1.23.2")
    implementation("org.apache.pdfbox:pdfbox:3.0.5")
    implementation("org.xerial:sqlite-jdbc:3.53.4.0")

    runtimeOnly("org.postgresql:postgresql")
    developmentOnly("org.springframework.boot:spring-boot-docker-compose")

    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testImplementation("org.springframework.boot:spring-boot-starter-security-test")
    testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
    testImplementation("org.testcontainers:testcontainers-postgresql")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

val testShard = (findProperty("test.shard") as String?)?.let { setting ->
    val parts = Regex("""(\d+)/(\d+)""").matchEntire(setting.trim())?.groupValues?.drop(1)?.map(String::toInt)
    require(parts != null && parts[0] in 1..parts[1]) {
        "test.shard must be <number>/<count> with 1 <= number <= count, not \"$setting\""
    }
    parts[0] - 1 to parts[1]
}

tasks.test {
    useJUnitPlatform()
    maxParallelForks = (findProperty("test.forks") as String?)?.toInt()
        ?: (Runtime.getRuntime().availableProcessors() - 2).coerceIn(1, 4)
    jvmArgs("-XX:TieredStopAtLevel=1", "-XX:ReservedCodeCacheSize=128m", "-XX:+UseSerialGC")
    testShard?.let { (index, count) ->
        exclude { file ->
            !file.isDirectory && Math.floorMod(
                file.relativePath.pathString.substringBefore('$').removeSuffix(".class").hashCode(), count) != index
        }
    }
}

tasks.named<org.springframework.boot.gradle.tasks.run.BootRun>("bootTestRun") {
    mainClass = "app.lector.E2eApplication"
}

tasks.register<org.springframework.boot.gradle.tasks.bundling.BootJar>("e2eJar") {
    description = "Packages the end-to-end backend (bootTestRun's app) as one jar, so CI builds it once"
    mainClass = "app.lector.E2eApplication"
    targetJavaVersion = JavaVersion.VERSION_21
    classpath(sourceSets.test.get().runtimeClasspath)
    archiveFileName = "e2e-backend.jar"
}

tasks.register<JavaExec>("markingTrial") {
    description = "Marks texts of known level with each candidate AI model and reports how close they come"
    mainClass = "app.lector.writing.MarkingTrial"
    classpath = sourceSets.test.get().runtimeClasspath
    val report = layout.buildDirectory.file("marking-trial/report.md")
    val texts = rootProject.file("data/known-levels").path
    argumentProviders.add(CommandLineArgumentProvider { listOf(report.get().asFile.path, texts) })
    jvmArgs("-Dstdout.encoding=UTF-8")
}

tasks.register<JavaExec>("wordingTrial") {
    description = "Marks rated texts with the app's level wording and with new wording, and reports which comes closer"
    mainClass = "app.lector.writing.WordingTrial"
    classpath = sourceSets.test.get().runtimeClasspath
    val report = layout.buildDirectory.file("wording-trial/report.md")
    val texts = rootProject.file("data/swiko").path
    argumentProviders.add(CommandLineArgumentProvider { listOf(report.get().asFile.path, texts) })
    jvmArgs("-Dstdout.encoding=UTF-8")
}

checkstyle {
    toolVersion = "14.3.0"
    configFile = rootProject.file("config/checkstyle/checkstyle.xml")
    isIgnoreFailures = false
    maxWarnings = 0
}

fun changedMainClasses(since: String): List<String> {
    fun git(vararg args: String) = providers.exec { commandLine("git", *args); workingDir = projectDir }
        .standardOutput.asText.get().lines()
    val files = git("diff", "--name-only", since, "--", "src/main/java") +
        git("ls-files", "--others", "--exclude-standard", "--", "src/main/java")
    val classes = files.map { it.trim() }
        .filter { it.endsWith(".java") && (rootProject.file(it).exists() || file(it).exists()) }
        .map { it.substringAfter("src/main/java/").removeSuffix(".java").replace('/', '.') }
        .distinct()
    if (classes.isEmpty()) {
        throw GradleException("No backend main classes changed since $since")
    }
    return classes.flatMap { listOf(it, "$it$*") }
}

pitest {
    pitestVersion = "1.30.0"
    junit5PluginVersion = "1.2.3"
    targetClasses = (findProperty("pitest.targets") as String?)?.split(",")
        ?: (findProperty("pitest.since") as String?)?.let { changedMainClasses(it) }
        ?: listOf("app.lector.*")
    targetTests = (findProperty("pitest.tests") as String?)?.split(",") ?: listOf("app.lector.*")
    excludedClasses = listOf("app.lector.LectorApplication")
    threads = 4
    outputFormats = listOf("HTML", "XML")
    timestampedReports = false
    mutationThreshold = (findProperty("pitest.threshold") as String?)?.toInt() ?: 0
}
