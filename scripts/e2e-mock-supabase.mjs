import http from "node:http";

const PORT = Number(process.env.E2E_MOCK_SUPABASE_PORT || 54399);

const WEDDING_ID = "33333333-3333-4333-8333-333333333333";
const SESSION_AKAD_ID = "66666666-6666-4666-8666-666666666661";
const SESSION_RESEPSI_ID = "66666666-6666-4666-8666-666666666662";
const GUEST_ID = "99999999-9999-4999-8999-999999999999";
const GUEST_INVITE_TOKEN = "demo_guest_invite_token_2026";
const GUEST_QR_TOKEN = "demo_guest_qr_token_20260001";

// Pengguna uji untuk halaman /app. Harus sama dengan tests/e2e/session.ts.
const E2E_USER_ID = "11111111-1111-4111-8111-111111111111";
const E2E_USER_EMAIL = "pemilik-e2e@example.com";

function bearerSub(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  try {
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1] || "", "base64url").toString("utf8"),
    );
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

const E2E_WEDDING_ROW = {
  id: "33333333-3333-4333-8333-333333333333",
  display_name: "Rina & Dimas",
  partner_a_name: "Rina",
  partner_b_name: "Dimas",
  date_start: "2027-06-12",
  date_end: null,
  date_is_final: true,
  city: "Bandung",
  timezone: "Asia/Jakarta",
  guest_estimate: 200,
  total_budget: 150000000,
  status: "active",
  limits: { "invitation.watermark": true, "ai.monthly_tokens": 200000 },
};

const DEMO_INVITATION = {
  wedding_id: WEDDING_ID,
  slug: "rina-dimas-demo",
  template_key: "kertas-klasik",
  status: "published",
  rsvp_deadline: "2027-06-01T16:59:59.000Z",
  sections: [
    {
      id: "hero-1",
      type: "hero",
      visible: true,
      data: {
        openingText: "Dengan memohon rahmat Tuhan, kami mengundang Anda",
        subtitle: "Bandung, 12 Juni 2027",
        coverImageUrl: "",
      },
    },
    {
      id: "couple-1",
      type: "couple",
      visible: true,
      data: {
        partnerAFullName: "Rina Putri",
        partnerAParents: "Putri Bapak Hendra & Ibu Sari",
        partnerBFullName: "Dimas Pratama",
        partnerBParents: "Putra Bapak Agus & Ibu Dewi",
      },
    },
    {
      id: "schedule-1",
      type: "schedule",
      visible: true,
      data: { heading: "Rangkaian Acara", intro: "Kehadiran Anda adalah kebahagiaan kami." },
    },
    {
      id: "messages-1",
      type: "messages",
      visible: true,
      data: { heading: "Ucapan & Doa" },
    },
  ],
  weddings: {
    id: WEDDING_ID,
    display_name: "Rina & Dimas",
    partner_a_name: "Rina",
    partner_b_name: "Dimas",
    date_start: "2027-06-12",
    timezone: "Asia/Jakarta",
    status: "active",
    limits: { "invitation.watermark": true, "album.enabled": true },
  },
};

/** Undangan Daun Botani lengkap (prototype template): semua bagian terisi, galeri memakai gambar placeholder SVG. */
const PLACEHOLDER_PHOTO = (hue) =>
  `http://127.0.0.1:${process.env.E2E_MOCK_SUPABASE_PORT || 54399}/placeholder/${hue}.svg`;

const BOTANI_INVITATION = {
  ...DEMO_INVITATION,
  slug: "rina-dimas-botani",
  template_key: "daun-botani",
  sections: [
    {
      id: "hero-1",
      type: "hero",
      visible: true,
      data: {
        headline: "",
        subheadline:
          "Dengan memohon rahmat Tuhan Yang Maha Esa, kami mengundang Anda untuk hadir di hari bahagia kami.",
        coverImageUrl: "",
      },
    },
    {
      id: "couple-1",
      type: "couple",
      visible: true,
      data: {
        partnerAFullName: "Rina Putri Lestari",
        partnerAParents: "Putri dari Bapak Hendra & Ibu Sari",
        partnerBFullName: "Dimas Pratama",
        partnerBParents: "Putra dari Bapak Agus & Ibu Dewi",
        partnerAPhotoUrl: PLACEHOLDER_PHOTO(20),
        quote:
          "Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu pasangan dari jenismu sendiri.",
      },
    },
    {
      id: "story-1",
      type: "story",
      visible: true,
      data: {
        title: "Kisah Kami",
        body: "Kami bertemu di sebuah perpustakaan kecil di Bandung, ketika dua orang asing berebut buku yang sama.\n\nDari obrolan tentang buku, kami belajar bahwa rumah bisa berupa seseorang.",
      },
    },
    {
      id: "schedule-1",
      type: "schedule",
      visible: true,
      data: { title: "Rangkaian Acara", intro: "Kehadiran Anda adalah kebahagiaan kami." },
    },
    {
      id: "gallery-1",
      type: "gallery",
      visible: true,
      data: {
        title: "Momen Kami",
        imageUrls: [
          PLACEHOLDER_PHOTO(150),
          PLACEHOLDER_PHOTO(110),
          PLACEHOLDER_PHOTO(170),
          PLACEHOLDER_PHOTO(130),
        ],
      },
    },
    {
      id: "envelope-1",
      type: "envelope",
      visible: true,
      data: {
        title: "Tanda Kasih",
        note: "Doa restu Anda sudah cukup. Bila ingin berbagi, kami sampaikan terima kasih.",
        bankAccounts: [
          {
            bankName: "Bank Contoh",
            accountNumber: "1234567890",
            accountHolder: "Rina Putri Lestari",
          },
        ],
        qrisImageUrl: "",
      },
    },
    { id: "music-1", type: "music", visible: true, data: { trackKey: "gamelan-lembut" } },
    { id: "messages-1", type: "messages", visible: true, data: { title: "Ucapan & Doa" } },
  ],
};

/** Variasi untuk menguji editor (urutan dan visibilitas blok) dan override tema pemilik. */
const BOTANI_CUSTOM_INVITATION = {
  ...BOTANI_INVITATION,
  slug: "rina-dimas-botani-kustom",
  theme: { accent: "#7a2832", accentSoft: "#f3e4e5", pageBg: "#faf4ee", font: "sans" },
  sections: [
    BOTANI_INVITATION.sections[0],
    BOTANI_INVITATION.sections[3],
    BOTANI_INVITATION.sections[1],
    { ...BOTANI_INVITATION.sections[2], visible: false },
    BOTANI_INVITATION.sections[4],
    BOTANI_INVITATION.sections[7],
  ],
};

/** Satu undangan lengkap per template lain, slug `rina-dimas-<template>`, untuk e2e dan Lighthouse. */
const OTHER_TEMPLATE_KEYS = [
  "kertas-klasik",
  "senja-terakota",
  "minimalis-modern",
  "adat-anggun",
  "sinema-hangat",
];
const TEMPLATE_INVITATIONS = Object.fromEntries(
  OTHER_TEMPLATE_KEYS.map((key) => [
    `rina-dimas-${key}`,
    { ...BOTANI_INVITATION, slug: `rina-dimas-${key}`, template_key: key },
  ]),
);

const DEMO_SESSIONS = [
  {
    id: SESSION_AKAD_ID,
    kind: "akad",
    name: "Akad Nikah",
    starts_at: "2027-06-12T01:00:00.000Z",
    ends_at: "2027-06-12T03:00:00.000Z",
    venue_name: "Pendopo Utama Bandung",
    venue_address: "Jl. Asia Afrika No. 10, Bandung",
    maps_url: "",
  },
  {
    id: SESSION_RESEPSI_ID,
    kind: "resepsi",
    name: "Resepsi",
    starts_at: "2027-06-12T04:00:00.000Z",
    ends_at: "2027-06-12T07:00:00.000Z",
    venue_name: "Ballroom Bandung",
    venue_address: "Jl. Asia Afrika No. 10, Bandung",
    maps_url: "",
  },
];

const EXTRA_MESSAGE_NAMES = [
  "Sahabat Kuliah",
  "Tim Kantor",
  "Tetangga",
  "Om Budi",
  "Tante Rina",
  "Kak Sinta",
  "Pak RT",
];

const DEMO_MESSAGES = [
  {
    id: "msg-1",
    display_name: "Keluarga Besar",
    message: "Semoga menjadi keluarga sakinah, mawaddah, warahmah.",
    created_at: "2026-12-01T08:00:00.000Z",
  },
];

EXTRA_MESSAGE_NAMES.forEach((name, i) =>
  DEMO_MESSAGES.push({
    id: `msg-extra-${i}`,
    display_name: name,
    message: "Selamat menempuh hidup baru. Semoga bahagia dan penuh berkah.",
    created_at: `2026-12-0${i + 2}T08:00:00.000Z`,
  }),
);

let storedRsvps = [];

function sendJson(res, status, payload) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

function sendMaybeSingle(res, req, row) {
  const wantsObject = (req.headers.accept || "").includes("application/vnd.pgrst.object+json");
  if (!row) {
    if (wantsObject) {
      sendJson(res, 406, { code: "PGRST116", details: "The result contains 0 rows" });
      return;
    }
    sendJson(res, 200, []);
    return;
  }
  sendJson(res, 200, wantsObject ? row : [row]);
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

// Undangan milik pemilik uji: stateful agar alur simpan (PATCH) bisa diuji end-to-end.
let ownerInvitation = {
  ...DEMO_INVITATION,
  id: "99999999-9999-4999-8999-999999999999",
  slug: "rina-dimas-pemilik",
  status: "draft",
  published_at: null,
  sections: [],
  theme: {},
  wa_message_template: "",
};
let ownerInvitationSaves = 0;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname;

  if (pathname === "/health") {
    sendJson(res, 200, { ok: true });
    return;
  }

  // Auth: hanya token milik pengguna uji yang dikenali. Tanpa token, smoke test
  // redirect /app -> /masuk tetap berlaku.
  if (pathname === "/auth/v1/user" && bearerSub(req) === E2E_USER_ID) {
    sendJson(res, 200, {
      id: E2E_USER_ID,
      aud: "authenticated",
      role: "authenticated",
      email: E2E_USER_EMAIL,
    });
    return;
  }
  if (pathname.startsWith("/auth/v1/")) {
    sendJson(res, 401, { error: "unauthorized", message: "No active session" });
    return;
  }

  // Tabel yang hanya terlihat oleh pengguna uji yang login (RLS tiruan).
  if (req.method === "GET" && bearerSub(req) === E2E_USER_ID) {
    if (pathname === "/rest/v1/wedding_members") {
      const row = {
        id: "44444444-4444-4444-8444-444444444444",
        role: "owner",
        permissions: {},
        weddings: E2E_WEDDING_ROW,
      };
      sendMaybeSingle(res, req, row);
      return;
    }
    if (pathname === "/rest/v1/weddings") {
      sendMaybeSingle(res, req, E2E_WEDDING_ROW);
      return;
    }
  }

  const placeholder = pathname.match(/^\/placeholder\/(\d{1,3})\.svg$/);
  if (req.method === "GET" && placeholder) {
    res.writeHead(200, { "content-type": "image/svg+xml" });
    res.end(
      `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="hsl(${placeholder[1]} 22% 72%)"/></svg>`,
    );
    return;
  }

  // RPC endpoints
  if (req.method === "POST" && pathname === "/rest/v1/rpc/rpc_hit_rate_limit") {
    sendJson(res, 200, [
      {
        allowed: true,
        current_count: 1,
        reset_at: new Date(Date.now() + 60_000).toISOString(),
      },
    ]);
    return;
  }

  if (req.method === "POST" && pathname === "/rest/v1/rpc/rpc_public_rsvp_stats") {
    sendJson(res, 200, [{ attending_guests: 3, attending_pax: 5, declined_guests: 1 }]);
    return;
  }

  if (req.method === "POST" && pathname === "/rest/v1/rpc/rpc_public_album") {
    sendJson(res, 200, []);
    return;
  }

  if (req.method === "POST" && pathname === "/rest/v1/rpc/rpc_mark_invitation_opened") {
    sendJson(res, 200, true);
    return;
  }

  if (req.method === "POST" && pathname === "/rest/v1/rpc/rpc_submit_rsvp") {
    const body = await readJsonBody(req);
    if (body.p_invite_token !== GUEST_INVITE_TOKEN) {
      sendJson(res, 400, { message: "invalid_token" });
      return;
    }
    const responses = Array.isArray(body.p_responses) ? body.p_responses : [];
    storedRsvps = responses.map((item) => ({
      event_session_id: item.event_session_id,
      status: item.status,
      pax_count: item.pax_count,
    }));
    const attending = storedRsvps.filter((r) => r.status === "attending").length;
    sendJson(res, 200, {
      guest_id: GUEST_ID,
      slug: "rina-dimas-demo",
      attending_sessions: attending,
      qr_token: attending > 0 ? GUEST_QR_TOKEN : null,
    });
    return;
  }

  if (req.method === "GET" && pathname === "/__e2e/owner-invitation") {
    sendJson(res, 200, { status: ownerInvitation.status, saves: ownerInvitationSaves });
    return;
  }
  if (
    (req.method === "PATCH" || req.method === "POST") &&
    pathname === "/rest/v1/invitations" &&
    bearerSub(req) === E2E_USER_ID
  ) {
    const body = await readJsonBody(req);
    ownerInvitation = { ...ownerInvitation, ...body };
    ownerInvitationSaves += 1;
    sendJson(res, 200, [{ slug: ownerInvitation.slug }]);
    return;
  }

  // PostgREST table reads
  if (
    req.method === "GET" &&
    pathname === "/rest/v1/invitations" &&
    url.searchParams.get("wedding_id") === `eq.${WEDDING_ID}`
  ) {
    sendMaybeSingle(res, req, ownerInvitation);
    return;
  }
  if (req.method === "GET" && pathname === "/rest/v1/invitations") {
    const slugParam = url.searchParams.get("slug");
    const match =
      slugParam === "eq.rina-dimas-demo"
        ? DEMO_INVITATION
        : slugParam === "eq.rina-dimas-botani"
          ? BOTANI_INVITATION
          : slugParam === "eq.rina-dimas-botani-kustom"
            ? BOTANI_CUSTOM_INVITATION
            : (TEMPLATE_INVITATIONS[(slugParam ?? "").replace(/^eq\./, "")] ?? null);
    sendMaybeSingle(res, req, match);
    return;
  }

  if (req.method === "GET" && pathname === "/rest/v1/event_sessions") {
    sendJson(res, 200, DEMO_SESSIONS);
    return;
  }

  if (req.method === "GET" && pathname === "/rest/v1/guest_messages") {
    sendJson(res, 200, DEMO_MESSAGES);
    return;
  }

  if (req.method === "GET" && pathname === "/rest/v1/guests") {
    const tokenParam = url.searchParams.get("invite_token");
    const match =
      tokenParam === `eq.${GUEST_INVITE_TOKEN}`
        ? {
            id: GUEST_ID,
            name: "Tamu Demo",
            pax_quota: 2,
            invite_token: GUEST_INVITE_TOKEN,
            qr_token: GUEST_QR_TOKEN,
          }
        : null;
    sendMaybeSingle(res, req, match);
    return;
  }

  if (req.method === "GET" && pathname === "/rest/v1/guest_sessions") {
    sendJson(res, 200, [
      { event_session_id: SESSION_AKAD_ID },
      { event_session_id: SESSION_RESEPSI_ID },
    ]);
    return;
  }

  if (req.method === "GET" && pathname === "/rest/v1/rsvps") {
    sendJson(res, 200, storedRsvps);
    return;
  }

  sendJson(res, 200, []);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[e2e-mock-supabase] listening on http://127.0.0.1:${PORT}`);
});
