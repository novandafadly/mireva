import http from "node:http";

const PORT = Number(process.env.E2E_MOCK_SUPABASE_PORT || 54399);

const WEDDING_ID = "33333333-3333-4333-8333-333333333333";
const SESSION_AKAD_ID = "66666666-6666-4666-8666-666666666661";
const SESSION_RESEPSI_ID = "66666666-6666-4666-8666-666666666662";
const GUEST_ID = "99999999-9999-4999-8999-999999999999";
const GUEST_INVITE_TOKEN = "demo_guest_invite_token_2026";
const GUEST_QR_TOKEN = "demo_guest_qr_token_20260001";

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
    limits: { "invitation.watermark": true },
  },
};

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

const DEMO_MESSAGES = [
  {
    id: "msg-1",
    display_name: "Keluarga Besar",
    message: "Semoga menjadi keluarga sakinah, mawaddah, warahmah.",
    created_at: "2026-12-01T08:00:00.000Z",
  },
];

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

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = url.pathname;

  if (pathname === "/health") {
    sendJson(res, 200, { ok: true });
    return;
  }

  // Auth endpoints: selalu unauthenticated untuk smoke test redirect /app -> /masuk.
  if (pathname.startsWith("/auth/v1/")) {
    sendJson(res, 401, { error: "unauthorized", message: "No active session" });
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

  // PostgREST table reads
  if (req.method === "GET" && pathname === "/rest/v1/invitations") {
    const slugParam = url.searchParams.get("slug");
    const match = slugParam === "eq.rina-dimas-demo" ? DEMO_INVITATION : null;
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
