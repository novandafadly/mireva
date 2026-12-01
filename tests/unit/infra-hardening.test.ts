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

  it("patch-envoy-lds.sh menghapus query string dari log dan membatasi CORS ke SITE_URL (SEC-04)", () => {
    const dir = mkdtempSync(join(tmpdir(), "envoy-lds-"));
    try {
      const target = join(dir, "lds.template.yaml");
      writeFileSync(
        target,
        [
          'inline_string: "%REQ(:METHOD)% %REQ(X-ENVOY-ORIGINAL-PATH?:PATH)% %PROTOCOL%"',
          "cors:",
          "  allow_origin_string_match:",
          "    - safe_regex:",
          '        regex: ".*"',
          '  allow_methods: "GET,POST"',
        ].join("\n"),
      );

      const result = spawnSync("sh", [resolve(root, "infra/supabase/patch-envoy-lds.sh"), target], {
        encoding: "utf8",
      });
      expect(result.status, result.stderr).toBe(0);

      const patched = readFileSync(target, "utf8");
      expect(patched).toContain("%REQ_WITHOUT_QUERY(X-ENVOY-ORIGINAL-PATH?:PATH)%");
      expect(patched).not.toContain("%REQ(X-ENVOY-ORIGINAL-PATH?:PATH)%");
      expect(patched).toContain("exact: '${SITE_URL}'");
      expect(patched).not.toContain('regex: ".*"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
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
    expect(appNginx).toContain("X-Accel-Buffering");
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

    const service = read(`infra/supabase/${slug}-backup.service`);
    const timer = read(`infra/supabase/${slug}-backup.timer`);
    expect(service).toContain("backup.sh");
    expect(timer).toContain("OnCalendar=");
  });
});
