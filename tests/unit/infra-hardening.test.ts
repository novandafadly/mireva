import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { brand } from "@/config/brand";

const root = process.cwd();
const slug = brand.name.toLowerCase();
const read = (relativePath: string) => readFileSync(resolve(root, relativePath), "utf8");

describe("hardening infrastruktur infra/supabase dan infra/app (#13)", () => {
  it("skrip shell infra valid secara sintaks (sh -n)", () => {
    for (const file of [
      "infra/supabase/firewall.sh",
      "infra/supabase/install.sh",
      "infra/supabase/backup.sh",
      "infra/supabase/patch-envoy-lds.sh",
      "infra/supabase/set-env.sh",
    ]) {
      const check = spawnSync("sh", ["-n", resolve(root, file)], { encoding: "utf8" });
      expect(check.status, `${file}: ${check.stderr}`).toBe(0);
    }
  });

  it("firewall.sh mendukung ip6tables selain iptables (SEC-01)", () => {
    const firewall = read("infra/supabase/firewall.sh");
    expect(firewall).toContain("ip6tables");
    expect(firewall).toContain("DOCKER-USER");
  });

  describe("patch-envoy-lds.sh (SEC-04)", () => {
    const patchScript = resolve(root, "infra/supabase/patch-envoy-lds.sh");
    const ldsFixture = [
      "access_log:",
      "  - name: envoy.access_loggers.stdout",
      "    typed_config:",
      "      log_format:",
      "        text_format_source:",
      '          inline_string: "%REQ(:METHOD)% %REQ(X-ENVOY-ORIGINAL-PATH?:PATH)% %PROTOCOL%"',
      "cors:",
      "  allow_origin_string_match:",
      "    - safe_regex:",
      '        regex: ".*"',
      '  allow_methods: "GET,POST"',
      "",
    ].join("\n");
    const entrypointFixture = [
      "#!/bin/sh",
      'sed -e "s|\\${SUPABASE_PUBLIC_URL}|${SUPABASE_PUBLIC_URL}|g" \\',
      '    -e "s|\\${DASHBOARD_BASIC_AUTH}|${DASHBOARD_BASIC_AUTH}|g" \\',
      "    /etc/envoy/lds.template.yaml > /etc/envoy/lds.yaml",
      "",
    ].join("\n");

    const withFixture = (
      lds: string,
      entrypoint: string,
      run: (dir: string, target: string) => void,
    ) => {
      const dir = mkdtempSync(join(tmpdir(), "envoy-lds-"));
      try {
        const target = join(dir, "lds.template.yaml");
        writeFileSync(target, lds);
        writeFileSync(join(dir, "docker-entrypoint.sh"), entrypoint);
        run(dir, target);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    };
    const patch = (target: string) => spawnSync("sh", [patchScript, target], { encoding: "utf8" });

    it("menghapus query string dari log, menambah formatters, dan membatasi CORS ke SITE_URL", () => {
      withFixture(ldsFixture, entrypointFixture, (_dir, target) => {
        const result = patch(target);
        expect(result.status, result.stderr).toBe(0);

        const patched = readFileSync(target, "utf8");
        expect(patched).toContain("%REQ_WITHOUT_QUERY(X-ENVOY-ORIGINAL-PATH?:PATH)%");
        expect(patched).not.toContain("%REQ(X-ENVOY-ORIGINAL-PATH?:PATH)%");
        // Envoy menolak REQ_WITHOUT_QUERY tanpa ekstensi ini; sejajar dengan text_format_source.
        expect(patched).toContain(
          "        formatters:\n          - name: envoy.formatter.req_without_query",
        );
        expect(patched).toContain(
          "envoy.extensions.formatter.req_without_query.v3.ReqWithoutQuery",
        );
        expect(patched).toContain("exact: '${SITE_URL}'");
        expect(patched).not.toContain('regex: ".*"');
      });
    });

    it("mengisi ${SITE_URL} lewat sed di docker-entrypoint.sh", () => {
      withFixture(ldsFixture, entrypointFixture, (dir, target) => {
        expect(patch(target).status).toBe(0);
        const entrypoint = readFileSync(join(dir, "docker-entrypoint.sh"), "utf8");
        expect(entrypoint).toContain('-e "s|\\${SITE_URL}|${SITE_URL}|g" \\');
        // Disisipkan sebelum baris yang menutup perintah sed (berakhir tanpa backslash).
        expect(entrypoint.indexOf("SITE_URL")).toBeLessThan(
          entrypoint.indexOf("/etc/envoy/lds.template.yaml"),
        );
      });
    });

    it("idempoten: dijalankan dua kali tidak mengubah hasil", () => {
      withFixture(ldsFixture, entrypointFixture, (dir, target) => {
        expect(patch(target).status).toBe(0);
        const lds = readFileSync(target, "utf8");
        const entrypoint = readFileSync(join(dir, "docker-entrypoint.sh"), "utf8");
        expect(patch(target).status).toBe(0);
        expect(readFileSync(target, "utf8")).toBe(lds);
        expect(readFileSync(join(dir, "docker-entrypoint.sh"), "utf8")).toBe(entrypoint);
      });
    });

    it("gagal keras tanpa patch setengah jadi bila entrypoint tidak memuat baris sed yang dicari", () => {
      withFixture(ldsFixture, "#!/bin/sh\necho hi\n", (_dir, target) => {
        const result = patch(target);
        expect(result.status).not.toBe(0);
        expect(result.stderr).toContain("docker-entrypoint.sh");
        expect(readFileSync(target, "utf8")).toBe(ldsFixture);
      });
    });

    it("gagal keras bila pola access_log atau CORS tidak ada", () => {
      withFixture("foo: bar\n", entrypointFixture, (_dir, target) => {
        expect(patch(target).status).not.toBe(0);
      });
    });
  });

  it("nginx-site.conf Supabase dan App menerapkan TLS/HSTS, limit_req, server_tokens off, dan proxy WS Realtime (SEC-06, OPS-02)", () => {
    const supaNginx = read("infra/supabase/nginx-site.conf");
    expect(supaNginx).toContain("server_tokens off;");
    expect(supaNginx).toContain("Strict-Transport-Security");
    expect(supaNginx).toContain("limit_req_zone");
    expect(supaNginx).toContain("location ^~ /realtime/v1/");
    expect(supaNginx).toContain("proxy_set_header Upgrade $http_upgrade;");
    expect(supaNginx).toContain('proxy_set_header Connection "upgrade";');
    expect(supaNginx).toContain("proxy_read_timeout 3600s;");

    const appNginx = read("infra/app/nginx-site.conf");
    expect(appNginx).toContain("server_tokens off;");
    expect(appNginx).toContain("Strict-Transport-Security");
    expect(appNginx).toContain("limit_req_zone");
    expect(appNginx).toContain("proxy_connect_timeout");
    expect(appNginx).toContain("__UPSTREAM__");
    // add_header di level location menghapus semua add_header level server (HSTS, nosniff, XFO).
    const appLocation = appNginx.match(/location \/ \{[^}]*proxy_pass[\s\S]*?\n    \}/)?.[0] ?? "";
    expect(appLocation).toContain("proxy_pass");
    expect(appLocation).not.toMatch(/^\s*add_header\s/m);
  });

  it("install.sh menetapkan DISABLE_SIGNUP=true, memvalidasi seluruh kunci, dan tidak memakai chmod a+rX global (SEC-05, SEC-08)", () => {
    const install = read("infra/supabase/install.sh");
    expect(install).toContain("DISABLE_SIGNUP true");
    expect(install).toContain("SECRET_KEY_BASE");
    expect(install).toContain("REALTIME_DB_ENC_KEY");
    expect(install).toContain("VAULT_ENC_KEY");
    expect(install).toContain("PG_META_CRYPTO_KEY");
    expect(install).toContain("patch-envoy-lds.sh");
    expect(install).not.toContain("chmod -R a+rX");
  });

  it("compose override membatasi memori seluruh service dan men-tuning Postgres + PostgREST (OPS-02, OPS-03, OPS-05, OPS-06)", () => {
    const compose = read(`infra/supabase/compose.${slug}.yml`);
    expect(compose).toMatch(/realtime:[\s\S]*?mem_limit:\s*512m/);
    expect(compose).toMatch(/db:[\s\S]*?shm_size:\s*256m/);
    expect(compose).toContain("shared_buffers=");
    expect(compose).toContain("PGRST_DB_POOL");
    // Entrypoint Envoy mengisi origin CORS dari SITE_URL milik service api-gw (SEC-04).
    expect(compose).toMatch(/api-gw:[\s\S]*?environment:[\s\S]*?\n\s+SITE_URL:/);
    for (const service of ["studio", "meta", "imgproxy", "functions", "supavisor"]) {
      expect(compose).toMatch(new RegExp(`${service}:[\\s\\S]*?mem_limit:`));
    }
  });

  it("backup.sh memakai trap, globals-only, db-config, enkripsi age, sync off-site, dead-man's switch, dan unit systemd (SEC-05, OPS-01)", () => {
    const backup = read("infra/supabase/backup.sh");
    expect(backup).toContain("trap ");
    expect(backup).toContain("pg_dumpall");
    expect(backup).toContain("--globals-only");
    expect(backup).toContain("db-config");
    expect(backup).toContain("age");
    expect(backup).not.toMatch(/^\s*cp\s+\.env\s+/m);
    expect(backup).toContain("rclone");
    expect(backup).toContain("BACKUP_HEALTHCHECK_URL");
    // Semua artefak dienkripsi sebelum dipromosikan/diunggah, dan berkas mentah dihapus.
    const encryptLoop = backup.match(/for f in ([^;]+); do[\s\S]*?\ndone/)?.[0] ?? "";
    for (const artifact of ["postgres.dump", "globals.sql", "db-config.tar.gz", "storage.tar.gz"]) {
      expect(encryptLoop).toContain(artifact);
    }
    expect(encryptLoop).toContain('age -r "$age_recipient"');
    expect(encryptLoop).toContain('rm -f "$partial/$f"');
    expect(backup.indexOf("for f in postgres.dump")).toBeLessThan(
      backup.indexOf('mv "$partial" "$target"'),
    );

    const service = read(`infra/supabase/${slug}-backup.service`);
    const timer = read(`infra/supabase/${slug}-backup.timer`);
    expect(service).toContain("backup.sh");
    expect(timer).toContain("OnCalendar=");
  });

  it("compose aplikasi mengikat alamat dan port dari .env proyek, bawaan loopback (jaringan privat)", () => {
    const compose = read("infra/app/compose.yml");
    expect(compose).toContain("${APP_BIND_ADDR:-127.0.0.1}:${APP_PORT:-3000}:3000");
  });

  it("deploy CI memakai berkas konfigurasi SSH dengan ProxyJump opsional, bukan ssh -J (hop pertama butuh -i dan known_hosts)", () => {
    const ci = read(".github/workflows/ci.yml");
    expect(ci).toContain("DEPLOY_JUMP_HOST");
    expect(ci).toContain("ProxyJump jump");
    expect(ci).toContain("ssh -F ~/.ssh/deploy_config target");
    expect(ci).toContain("StrictHostKeyChecking yes");
    expect(ci.replace(/^\s*#.*$/gm, "")).not.toMatch(/ssh\s+-J\b/);
  });

  it("Dockerfile menyalin folder public ke image standalone agar aset statis tidak 404", () => {
    const dockerfile = read("Dockerfile");
    expect(dockerfile).toContain("COPY --from=build /app/public ./public");
  });
});
