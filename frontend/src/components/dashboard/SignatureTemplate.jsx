import React, { useEffect, useState } from "react";
import { Globe, Mail, MessageCircle } from "lucide-react";
import FlowPages from "./FlowPages";
import LetterheadArt from "./LetterheadArt";
import { FOOTER_BOX, HEADER_BOX, footerShapes, headerShapes, letterheadOf, whiteLogo } from "../../utils/letterhead";
import { parseStayDate } from "../../utils/hotelOptions";
import { properCase } from "../../utils/properCase";
import { ordinal, signatureOptions, transportByDay, toLines } from "../../utils/signatureOptions";

// Signature (Package Options): one document with up to three hotel packages
// (quote table + hotel cards per package), transport, a day-wise plan with
// bullets, inclusions / exclusions, policies, payment and contact. Pages are
// laid out by FlowPages by real heights; the PDF export captures `.sig-page`.
//
// Typography: Montserrat, body 14px (10.5pt), line height 1.6, #111827;
// bullets sit on the first line's centre.
//
// Header and footer: the agency's letterhead style (Settings → Branding):
// Wave, Stripes, Bubbles or Frame shapes in its two brand colours, with the
// logo and contacts on top. The document ends with one closing page.

const INK = "#111827";
const BODY = 14;
const LH = 1.6;
const SIDE = 40; // page side margin, px

const fmt = (d, opts) => (d ? d.toLocaleDateString("en-GB", opts) : "");
const starCount = (category) => Number(String(category ?? "").match(/[1-5]/)?.[0]) || 0;

const SignatureTemplate = ({
  tripInfo = {},
  itinerary = [],
  accommodations = [],
  transportation = [],
  agencySettings = {},
  inclusions = [],
  exclusions = [],
  policies = {},
  includeGST = true,
}) => {
  const formatImageUrl = (path) => {
    if (!path) return null;
    if (/^(https?:|data:|blob:)/.test(path)) return path;
    const apiBaseUrl = import.meta.env.VITE_API_URL || "http://localhost:8000/api";
    return `${apiBaseUrl}/storage/${path}`;
  };

  const primary = agencySettings.brandColor || "#FAA61A";
  const dark = agencySettings.secondaryColor || "#0D2D2D";
  const agencyName = agencySettings.agencyName || "ViaItinerary";
  // Frame letterhead: a white copy of the logo for its dark tab.
  const logoUrl = formatImageUrl(agencySettings.logo);
  const framed = letterheadOf(agencySettings.letterhead) === "frame";
  const [whiteCopy, setWhiteCopy] = useState({ src: null, url: null });
  const logoWhite = whiteCopy.src === logoUrl ? whiteCopy.url : null;
  useEffect(() => {
    let alive = true;
    if (framed && logoUrl) whiteLogo(logoUrl).then((url) => alive && setWhiteCopy({ src: logoUrl, url }));
    return () => {
      alive = false;
    };
  }, [framed, logoUrl]);
  const nights = parseInt(tripInfo.duration || 0, 10) || 0;
  const days = nights + 1;
  const adults = Number(tripInfo.adults) || 0;
  const kids = (Number(tripInfo.kidsUpto5) || 0) + (Number(tripInfo.kids5to12) || 0);
  const pax = adults + kids;
  const paxLabel = [adults ? `${adults} Adult${adults > 1 ? "s" : ""}` : "", kids ? `${kids} Kid${kids > 1 ? "s" : ""}` : ""]
    .filter(Boolean)
    .join(", ");
  const start = parseStayDate(tripInfo.startDate);
  const end = start ? new Date(start.getTime() + nights * 86400000) : null;

  const options = signatureOptions(accommodations, {
    startDate: tripInfo.startDate,
    cost: tripInfo.cost,
    names: tripInfo.hotelPackageNames,
    pax,
  });
  const multi = options.length > 1;
  const symbol = String(tripInfo.currency || "INR").match(/\(([^)]+)\)/)?.[1] || String(tripInfo.currency || "₹").split(" ")[0];
  const money = (n) => (n == null ? "On request" : `${symbol} ${Math.round(n).toLocaleString("en-IN")} /-`);
  const gstNote = `(${includeGST ? "including" : "excluding"} GST)`;

  // ── Building blocks ──────────────────────────────────────────────────
  const bar = (title, sub) => (
    <div
      style={{
        background: `${primary}1F`,
        borderLeft: `5px solid ${primary}`,
        borderRadius: "0 8px 8px 0",
        padding: "8px 16px",
        margin: `22px ${SIDE}px 14px`,
      }}
    >
      {sub && (
        <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "1.2px", textTransform: "uppercase", color: dark, opacity: 0.65 }}>
          {sub}
        </div>
      )}
      <div style={{ fontSize: "15px", fontWeight: 800, color: dark, lineHeight: 1.3 }}>{title}</div>
    </div>
  );
  const label = { fontSize: "9.5px", fontWeight: 700, letterSpacing: "1.1px", textTransform: "uppercase", color: "#666666" };
  const value = { fontSize: "13px", fontWeight: 800, color: dark };
  const cell = { padding: "8px 10px", border: "1px solid #E8EBEE", verticalAlign: "top", fontSize: `${BODY}px` };
  const headCell = { ...cell, background: "#F5F7F9", fontSize: "10px", letterSpacing: "0.8px", textTransform: "uppercase", color: "#444444", textAlign: "left" };
  // A bullet line: the dot is centred on the first line of text.
  const bullet = (text, color, extra = {}) => (
    <div style={{ position: "relative", paddingLeft: "14px", paddingBottom: "5px", ...extra }}>
      <span
        style={{
          position: "absolute",
          left: 0,
          top: `calc(${LH / 2}em - 3px)`,
          width: "6px",
          height: "6px",
          borderRadius: "3px",
          background: color,
        }}
      />
      {text}
    </div>
  );
  const side = { padding: `0 ${SIDE}px` };
  const item = (key, node) => ({ key, node });
  // A heading and its first line travel together (never a heading alone at a page's foot).
  const listItems = (key, heading, lines, color) =>
    lines.map((line, i) => item(`${key}-${i}`, <>{i === 0 && heading}{bullet(line, color)}</>));

  const tableSection = (key, title, head, rows, extra = {}) => ({
    key,
    bar: title ? bar(title) : null,
    table: { className: "sig-table", head },
    wrap: { style: side },
    items: rows,
    ...extra,
  });

  // ── Cover, greeting, facts ───────────────────────────────────────────
  const cover = (
    <div style={{ marginTop: "16px", background: dark, borderRadius: "14px", overflow: "hidden" }}>
      {tripInfo.image && (
        <img src={formatImageUrl(tripInfo.image)} alt="" style={{ width: "100%", height: "300px", objectFit: "cover", display: "block" }} />
      )}
      <div style={{ padding: "14px 24px 16px", color: "#fff" }}>
        <div style={{ fontSize: "24px", fontWeight: 800, lineHeight: 1.15 }}>
          {nights} {nights === 1 ? "Night" : "Nights"} / {days} {days === 1 ? "Day" : "Days"}
        </div>
        <div style={{ fontSize: "14px", fontWeight: 600, opacity: 0.85 }}>{tripInfo.tripTitle}</div>
      </div>
    </div>
  );
  const greeting = (
    <div style={{ marginTop: "18px", fontSize: "12.5px" }}>
      <b>Dear {tripInfo.clientName || "Guest"},</b>
      <p style={{ margin: "6px 0 0", color: "#333333" }}>
        {(agencySettings.greetingMessage ||
          "Greetings from {agencyName}. Our team has put together this quote for your upcoming trip. Please review it and let us know if you would like any changes.").replace("{agencyName}", agencyName)}
      </p>
    </div>
  );
  const facts = (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", marginTop: "14px", borderTop: "1px solid #EEF0F3", paddingTop: "10px" }}>
      {[
        ["Destination", tripInfo.destination || "-"],
        ["Start Date", start ? fmt(start, { day: "2-digit", month: "long", year: "numeric" }) : "TBD"],
        ["End Date", end ? fmt(end, { day: "2-digit", month: "long", year: "numeric" }) : "TBD"],
        ["Duration", `${nights} Nights / ${days} Days`],
        ["Pax", paxLabel || "-"],
        ["Trip ID", tripInfo.tripId || "-"],
      ].map(([k, v]) => (
        <div key={k}>
          <div style={label}>{k}</div>
          <div style={value}>{v}</div>
        </div>
      ))}
    </div>
  );

  // ── Quote table with the booking line ────────────────────────────────
  const waNumber = String(agencySettings.whatsapp || "").replace(/\D/g, "");
  const advancePct = Math.max(0, Math.min(100, Number(agencySettings.advancePercentage ?? 0)));
  const bookingLine = (cost, what) => {
    if (!cost || (!waNumber && !advancePct)) return null;
    const advance = Math.round((cost * advancePct) / 100);
    const text = `Hi ${agencyName}, I'd like to book ${what} for Trip #${tripInfo.tripId}${tripInfo.tripTitle ? ` (${tripInfo.tripTitle})` : ""}.`;
    return (
      <div style={{ marginTop: "6px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          {waNumber && (
            <a
              href={`https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ background: dark, color: "#fff", textDecoration: "none", fontSize: "10.5px", fontWeight: 800, padding: "5px 12px", borderRadius: "5px", whiteSpace: "nowrap", lineHeight: 1.4 }}
            >
              Book on WhatsApp »
            </a>
          )}
          {advance > 0 && (
            <span style={{ fontSize: "10.5px", fontWeight: 800, color: dark }}>
              Pay just {symbol} {advance.toLocaleString("en-IN")} as first instalment ({advancePct}%).
            </span>
          )}
        </div>
        <div style={{ fontSize: "9.5px", color: "#444444", marginTop: "3px" }}>
          {agencySettings.upiId ? <>Pay via UPI: <b>{agencySettings.upiId}</b> or bank transfer.</> : "Pay by bank transfer or UPI."}
        </div>
      </div>
    );
  };
  const quoteRows = (options.length ? options : [{ index: 0, name: "", cost: Number(tripInfo.cost) || 0 }]).map((o, i) =>
    item(
      `q-${i}`,
      <tr>
        {multi && <td style={cell}>{i + 1}</td>}
        {multi && <td style={{ ...cell, fontWeight: 800, color: dark }}>{o.name}</td>}
        <td style={cell}>
          <div style={{ fontSize: "16px", fontWeight: 800, color: dark }}>{money(o.cost)}</div>
          <div style={{ fontSize: "10px", color: "#666666" }}>{gstNote}</div>
          {bookingLine(o.cost, multi ? `Option ${i + 1} (${o.name})` : "this trip")}
        </td>
      </tr>,
    ),
  );
  const quoteHead = (
    <thead>
      <tr>
        {multi && <th style={{ ...headCell, width: "30px" }}>#</th>}
        {multi && <th style={headCell}>Option</th>}
        <th style={{ ...headCell, width: multi ? "58%" : "auto" }}>Total ({String(tripInfo.currency || "INR").split(" ")[0]})</th>
      </tr>
    </thead>
  );

  // ── Hotel cards ─────────────────────────────────────────────────────
  const hotelCard = (stay) => {
    const stars = starCount(stay.category);
    return (
      <div style={{ display: "flex", gap: "12px", border: "1px solid #E8EBEE", borderRadius: "10px", padding: "12px 14px", marginBottom: "10px", background: "#fff" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div>
            {stay.nights.map((n) => (
              <span key={n} style={{ display: "inline-block", border: `1px solid ${primary}`, background: `${primary}22`, color: dark, fontWeight: 800, fontSize: "11px", lineHeight: 1.5, padding: "0 6px", borderRadius: "4px", marginRight: "3px" }}>
                {ordinal(n)}
              </span>
            ))}
            <span style={{ color: "#444444" }}>{stay.count > 1 ? "Nights" : "Night"} at </span>
            <b style={{ fontSize: "13px", color: dark }}>{stay.city}</b>
          </div>
          {stay.checkIns.length > 0 && (
            <div style={{ fontSize: "10px", color: "#666666" }}>
              Check-in on {stay.checkIns.map((d) => fmt(d, { day: "numeric", month: "short" })).join(" & ")}
            </div>
          )}
          <div style={{ fontSize: "15px", fontWeight: 800, color: primary, marginTop: "6px", lineHeight: 1.35 }}>
            {stay.name}
            {stay.showSimilar && !/similar/i.test(stay.name || "") && (
              <span style={{ fontSize: "11px", fontWeight: 600, color: "#666666" }}> / Similar</span>
            )}
          </div>
          {stars ? (
            <div style={{ fontSize: "14px", color: "#F5B301", lineHeight: 1.3 }}>
              {"★".repeat(stars)}
              <span style={{ color: "#D9DDE1" }}>{"★".repeat(5 - stars)}</span>
            </div>
          ) : stay.category ? (
            <div style={{ fontSize: "11px", color: "#444444" }}>{stay.category}</div>
          ) : null}
          <div style={{ display: "flex", gap: "26px", marginTop: "8px" }}>
            <div>
              <div style={label}>Rooms</div>
              <div style={{ fontWeight: 800 }}>{stay.rooms} {stay.roomType || "Room"}</div>
              {stay.paxText && <div style={{ fontSize: "10px", color: "#444444" }}>{stay.paxText}</div>}
            </div>
            <div>
              <div style={label}>Meal Plan</div>
              <div style={{ fontWeight: 800 }}>{stay.mealPlan || "Only Room"}</div>
            </div>
          </div>
          {stay.others.length > 0 && (
            <div style={{ fontSize: "10.5px", color: "#444444", marginTop: "6px" }}>
              Or: {stay.others.join(" / ")}
            </div>
          )}
        </div>
        {stay.photo && (
          <img src={formatImageUrl(stay.photo)} alt="" style={{ width: "196px", height: "140px", objectFit: "cover", borderRadius: "8px", flexShrink: 0 }} />
        )}
      </div>
    );
  };

  // ── Transport ───────────────────────────────────────────────────────
  const tDays = transportByDay(transportation, tripInfo.startDate);
  const vehicleLabel = (t) => `${t.quantity || 1} × ${properCase(t.vehicleType) || "Vehicle"}`;
  const vehiclesUsed = [...new Set(transportation.map(vehicleLabel))];
  const transportRows = tDays.flatMap((row) =>
    row.items.map((t, i) =>
      item(
        `t-${row.day}-${i}`,
        <tr>
          <td style={{ ...cell, ...(i > 0 ? { borderTopColor: "#fff" } : {}) }}>
            {i === 0 && (
              <>
                <b>{ordinal(row.day)}{row.lastDay ? ` – ${ordinal(row.lastDay)}` : ""} Day</b>
                {row.date && (
                  <div style={{ fontSize: "10px", color: "#666666" }}>
                    {[row.date, row.endDate].filter(Boolean).map((x) => fmt(x, { day: "2-digit", month: "short" })).join(" – ")}
                  </div>
                )}
              </>
            )}
          </td>
          <td style={cell}>
            {properCase(t.route || t.destination)}
            {t.tripType && <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#666666", textTransform: "uppercase" }}>{t.tripType}</div>}
            {t.remarks && <div style={{ fontSize: "10.5px", color: "#444444" }}>{t.remarks}</div>}
          </td>
          <td style={cell}>{vehicleLabel(t)}</td>
        </tr>,
      ),
    ),
  );
  const transportHead = (
    <thead>
      {vehiclesUsed.length > 0 && (
        <tr>
          <td colSpan={3} style={{ ...cell, fontSize: "12.5px", fontWeight: 800, color: dark }}>
            Transportation Used: {vehiclesUsed.join(", ")}
          </td>
        </tr>
      )}
      <tr>
        <th style={{ ...headCell, width: "100px" }}>Day</th>
        <th style={headCell}>Service</th>
        <th style={{ ...headCell, width: "130px" }}>Vehicle</th>
      </tr>
    </thead>
  );

  // ── Day-wise itinerary: heading + first line, then one item per line ─
  const daysList = [...itinerary].sort((a, b) => (Number(a.day) || 0) - (Number(b.day) || 0));
  const dayItems = daysList.flatMap((day, i) => {
    const n = Number(day.day) || i + 1;
    const date = start ? new Date(start.getTime() + (n - 1) * 86400000) : null;
    const lines = toLines(day.activities?.length ? day.activities : day.description);
    const head = (
      <>
        {date && (
          <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#444444" }}>
            {fmt(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </div>
        )}
        <div style={{ fontSize: "15px", fontWeight: 800, color: primary, lineHeight: 1.35 }}>{day.title || day.location || `Day ${n}`}</div>
        {day.photo && (
          <img src={formatImageUrl(day.photo)} alt="" style={{ width: "100%", height: "190px", objectFit: "cover", borderRadius: "10px", margin: "8px 0" }} />
        )}
      </>
    );
    const badge = (
      <div style={{ width: "52px", flexShrink: 0, textAlign: "center", border: `1px solid ${primary}`, background: `${primary}1A`, borderRadius: "8px", padding: "6px 0", color: dark, height: "fit-content" }}>
        <div style={{ fontSize: "16px", fontWeight: 800, lineHeight: 1.1 }}>{ordinal(n)}</div>
        <div style={{ fontSize: "9px", fontWeight: 700, lineHeight: 1.2 }}>Day</div>
      </div>
    );
    const row = (key, left, body, last) =>
      item(key, (
        <div style={{ display: "flex", gap: "14px", paddingBottom: last ? "14px" : 0 }}>
          <div style={{ width: "52px", flexShrink: 0 }}>{left}</div>
          <div style={{ flex: 1, minWidth: 0 }}>{body}</div>
        </div>
      ));
    if (!lines.length) return [row(`d-${n}-0`, badge, head, true)];
    return lines.map((line, j) =>
      row(`d-${n}-${j}`, j === 0 ? badge : null, <>{j === 0 && head}{bullet(line, primary)}</>, j === lines.length - 1),
    );
  });

  // ── Inclusions, policies ────────────────────────────────────────────
  const incl = toLines(inclusions);
  const excl = toLines(exclusions);
  const subHead = (text, color, top = 0) => (
    <div style={{ fontSize: "14px", fontWeight: 800, margin: `${top}px 0 6px`, borderBottom: `2px solid ${color}`, display: "inline-block", paddingRight: "10px" }}>{text}</div>
  );
  const policyBlocks = [
    ["Terms & Conditions", policies.termsConditions],
    ["Cancellation Policy", policies.cancellationPolicy],
    ["Must Haves", policies.mustHaves],
    ["Your Roles & Responsibilities", policies.rolesResponsibilities],
    ["Additional Expenses (Indicative)", policies.additionalExpenses],
  ]
    .map(([title, v]) => [title, toLines(v)])
    .filter(([, items]) => items.length);

  const hasBank = agencySettings.accountNumber || agencySettings.bankName;
  // Email, website and WhatsApp: in the footer and on the closing page.
  const contacts = [
    agencySettings.email && { Icon: Mail, label: "Email", text: agencySettings.email },
    agencySettings.website && { Icon: Globe, label: "Website", text: agencySettings.website },
    agencySettings.whatsapp && { Icon: MessageCircle, label: "WhatsApp", text: agencySettings.whatsapp },
  ].filter(Boolean);
  const icon = (Icon, size, color) => <Icon size={size} color={color} strokeWidth={2.3} style={{ display: "block", flexShrink: 0 }} />;
  const closingPage = (
    <div style={{ textAlign: "center", padding: "70px 0 20px" }}>
      {agencySettings.logo && (
        <img src={formatImageUrl(agencySettings.logo)} alt="" style={{ maxHeight: "64px", maxWidth: "260px", objectFit: "contain", display: "block", margin: "0 auto 24px" }} />
      )}
      <div style={{ fontSize: "40px", fontWeight: 800, color: dark, lineHeight: 1.2 }}>Thank You!</div>
      <div style={{ width: "80px", height: "4px", background: primary, margin: "12px auto" }} />
      <div style={{ color: "#444444" }}>We look forward to hosting you, {tripInfo.clientName || "Guest"}.</div>
      {contacts.length > 0 && (
        <div style={{ marginTop: "34px", background: dark, borderRadius: "16px", padding: "20px 10px", display: "flex" }}>
          {contacts.map(({ Icon, label: name, text }, i) => (
            <div key={name} style={{ flex: 1, minWidth: 0, padding: "0 8px", borderLeft: i ? "1px solid rgba(255,255,255,0.18)" : "none" }}>
              <div style={{ display: "flex", justifyContent: "center" }}>{icon(Icon, 22, primary)}</div>
              <div style={{ fontSize: "9.5px", fontWeight: 700, letterSpacing: "1.5px", textTransform: "uppercase", color: primary, marginTop: "6px" }}>{name}</div>
              <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#fff", marginTop: "2px", overflowWrap: "anywhere", lineHeight: 1.4 }}>{text}</div>
            </div>
          ))}
        </div>
      )}
      <div style={{ fontSize: "13px", fontWeight: 700, letterSpacing: "4px", color: dark, textTransform: "uppercase", marginTop: "26px" }}>{agencyName}</div>
      {agencySettings.companyAddress && <div style={{ fontSize: "12px", color: "#444444", marginTop: "6px" }}>{agencySettings.companyAddress}</div>}
    </div>
  );

  // ── Sections, in document order ─────────────────────────────────────
  const sections = [
    { key: "intro", wrap: { style: side }, items: [item("cover", cover), item("greeting", greeting), item("facts", facts)] },
    tableSection("quote", `Quote Price${multi ? ` (${options.length} Package Options)` : ""}`, quoteHead, quoteRows),
    ...options.map((o, i) => ({
      key: `hotels-${o.index}`,
      bar: bar(`${multi ? `Option ${i + 1}: ` : ""}${o.name}`, "Hotels / Accommodations"),
      wrap: { style: side },
      items: o.cards.map((c) => item(c.key, hotelCard(c))),
    })),
    tableSection("transport", "Transportation", transportHead, transportRows),
    { key: "days", bar: bar("Day Wise Itinerary"), wrap: { style: side }, items: dayItems },
    {
      key: "incl",
      bar: bar("Inclusions / Exclusions"),
      wrap: { style: side },
      items: [
        ...listItems("inc", subHead("Inclusions", "#16A34A"), incl, "#16A34A"),
        // The closing note stays on the page with the last exclusion.
        ...excl.map((line, i) =>
          item(`exc-${i}`, (
            <>
              {i === 0 && subHead("Exclusions", "#DC2626", incl.length ? 10 : 0)}
              {bullet(line, "#DC2626")}
              {i === excl.length - 1 && (
                <div style={{ marginTop: "4px", borderLeft: "3px solid #DC2626", padding: "2px 10px", fontWeight: 700, color: "#92400E" }}>
                  Anything not mentioned in the inclusions is excluded.
                </div>
              )}
            </>
          )),
        ),
      ],
    },
    {
      key: "terms",
      bar: bar("Terms and Conditions"),
      wrap: { style: side },
      items: policyBlocks.flatMap(([title, lines]) =>
        listItems(title, <div style={{ fontSize: "12.5px", fontWeight: 800, color: dark, margin: "10px 0 5px" }}>{title}</div>, lines, dark),
      ),
    },
    hasBank
      ? tableSection(
          "bank",
          "Payment Details",
          null,
          [
            ["Beneficiary Name", agencySettings.beneficiaryName],
            ["Bank Name", agencySettings.bankName],
            ["Account Number", agencySettings.accountNumber],
            ["IFSC Code", agencySettings.ifscCode],
            ...(agencySettings.upiId ? [["UPI", agencySettings.upiId]] : []),
          ]
            .filter(([, v]) => v)
            .map(([k, v]) =>
              item(`b-${k}`, (
                <tr>
                  <td style={{ ...cell, ...label, width: "35%" }}>{k}</td>
                  <td style={{ ...cell, fontWeight: 700 }}>{v}</td>
                </tr>
              )),
            ),
        )
      : null,
    { key: "end", newPage: true, wrap: { style: side }, items: [item("closing", closingPage)] },
  ].filter(Boolean);

  // ── Letterhead: header and footer on every page ─────────────────────
  const style = letterheadOf(agencySettings.letterhead);
  const tag = tripInfo.tripId ? `Trip #${tripInfo.tripId}` : null;
  const logo = (height, { white = false, align = "right" } = {}) =>
    agencySettings.logo ? (
      <img
        src={white && logoWhite ? logoWhite : logoUrl}
        alt="Logo"
        style={{
          maxHeight: `${height}px`,
          maxWidth: "210px",
          objectFit: "contain",
          display: "block",
          marginLeft: align === "right" ? "auto" : 0,
          // Until the white copy is ready (or if it can't be made), a CSS one.
          filter: white && !logoWhite ? "brightness(0) invert(1)" : undefined,
        }}
      />
    ) : (
      <div style={{ fontSize: "16px", fontWeight: 800, letterSpacing: "2px", color: white ? "#fff" : dark, lineHeight: 1.2 }}>
        {agencyName.toUpperCase()}
      </div>
    );
  const tagText = { fontSize: "9.5px", fontWeight: 700, color: dark, marginTop: "4px", lineHeight: 1.3 };
  const contactLine = (iconBox) =>
    contacts.map(({ Icon, label: name, text }) => (
      <span key={name} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "10.5px", fontWeight: 700, color: dark, lineHeight: 1.3, whiteSpace: "nowrap" }}>
        {iconBox ? (
          <span style={{ width: `${iconBox.size}px`, height: `${iconBox.size}px`, borderRadius: "50%", background: iconBox.bg, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            {icon(Icon, Math.round(iconBox.size * 0.55), "#fff")}
          </span>
        ) : (
          icon(Icon, 14, dark)
        )}
        {text}
      </span>
    ));

  let headerOverlay;
  if (style === "frame") {
    headerOverlay = (
      <>
        <div style={{ position: "absolute", top: "36px", left: "30px", width: "196px", height: "50px", display: "flex", alignItems: "center" }}>
          {logo(44, { white: true, align: "left" })}
        </div>
        {tag && (
          <span style={{ position: "absolute", top: "44px", right: `${SIDE}px`, background: primary, color: dark, fontSize: "10px", fontWeight: 700, padding: "6px 16px", borderRadius: "20px", lineHeight: 1.3 }}>
            {tag}
          </span>
        )}
      </>
    );
  } else if (style === "bubbles") {
    headerOverlay = (
      <>
        <div style={{ position: "absolute", top: "26px", left: `${SIDE}px` }}>{logo(50, { align: "left" })}</div>
        <div style={{ position: "absolute", top: "16px", right: `${SIDE}px`, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "3px" }}>
          {contacts.map(({ Icon, label: name, text }) => (
            <span key={name} style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "10.5px", fontWeight: 700, color: dark, lineHeight: 1.3 }}>
              {text}
              <span style={{ width: "16px", height: "16px", borderRadius: "50%", background: dark, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                {icon(Icon, 9, "#fff")}
              </span>
            </span>
          ))}
          {tag && <div style={tagText}>{tag}</div>}
        </div>
      </>
    );
  } else {
    headerOverlay = (
      <div style={{ position: "absolute", top: style === "wave" ? "30px" : "42px", right: `${SIDE}px`, textAlign: "right" }}>
        {logo(44)}
        {tag && <div style={tagText}>{tag}</div>}
      </div>
    );
  }

  let footerOverlay = null;
  if (style === "frame") {
    footerOverlay = (
      <div style={{ position: "absolute", top: "14px", left: "40px", right: "54px", height: "44px", display: "flex", alignItems: "center", justifyContent: "space-around" }}>
        {contactLine(null)}
      </div>
    );
  } else if (style !== "bubbles") {
    footerOverlay = (
      <div style={{ position: "absolute", top: "12px", left: `${SIDE}px`, display: "flex", gap: "26px" }}>
        {contactLine({ size: 20, bg: style === "stripes" ? primary : dark })}
      </div>
    );
  }

  const header = (
    <>
      {style === "frame" && (
        <div style={{ position: "absolute", inset: "10px", border: `6px solid ${primary}`, borderRadius: "22px", pointerEvents: "none", zIndex: 1 }} />
      )}
      <div style={{ position: "relative", height: `${HEADER_BOX.h}px`, flexShrink: 0 }}>
        <LetterheadArt shapes={headerShapes(style, primary, dark)} box={HEADER_BOX} />
        {headerOverlay}
      </div>
    </>
  );
  const footer = (
    <div style={{ position: "relative", height: `${FOOTER_BOX.h}px`, flexShrink: 0, marginTop: "auto" }}>
      <LetterheadArt shapes={footerShapes(style, primary, dark)} box={FOOTER_BOX} />
      {footerOverlay}
    </div>
  );

  return (
    <div id="print-content" className="signature-template-wrapper">
      <style
        dangerouslySetInnerHTML={{
          __html: `
        @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800&display=swap');
        .signature-template-wrapper { position: relative; }
        .signature-template-wrapper, .signature-template-wrapper * {
          box-sizing: border-box;
          font-family: 'Montserrat', Helvetica, Arial, sans-serif;
        }
        .signature-template-wrapper .flow-measure,
        .signature-template-wrapper .sig-page {
          color: ${INK};
          font-size: ${BODY}px;
          line-height: ${LH};
        }
        .signature-template-wrapper p { margin: 0; }
        .signature-template-wrapper .sig-table { width: 100%; border-collapse: collapse; }
        .sig-page {
          width: 210mm;
          height: 297mm;
          margin: 40px auto;
          background: #fff;
          position: relative;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          box-shadow: 0 0 20px rgba(0,0,0,0.1);
          page-break-after: always;
          page-break-inside: avoid;
        }
        @media print {
          .sig-page { margin: 0; box-shadow: none; }
          .sig-page:last-child { page-break-after: avoid; }
        }`,
        }}
      />
      <FlowPages sections={sections} pageClassName="sig-page" renderTop={() => header} renderBottom={() => footer} />
    </div>
  );
};

export default SignatureTemplate;
