/* Egen måling på siden (Runa, 12.12.2026). KLAR, IKKE LAGT UT. Bare på my.voteapp.eu og egne arrangørsider, aldri på voteapp.eu eller stemmeapp.no.
   Bruk: legg inn på siden som lenken i e-posten/SMS-en peker til. Lenken ser ut som side?k=<24 tegn tilfeldig kode>.
   - Teller «side vist» først når siden faktisk er lastet og viser seg i et vindu (skiller mennesker fra sikkerhetsfiltre som bare henter lenken).
   - Videoer: send video-element-id i data-sporing, f.eks. <video data-sporing="gass-ikke-vind">. Milepæler start/25/50/75/100 regnes av faktisk sett tid.
   - Ingen informasjonskapsler, ingen IP, sted eller enhet lagres. Koden fjernes fra adressefeltet så den ikke følger med hvis siden deles.
   - Respekterer «Ikke spor» (DNT/GPC): da sendes ingenting. */
(function () {
  var SB = "https://xprcbxubejpazmdbpsmy.supabase.co";           // me-voteapp
  var KEY = "sb_publishable_XNkWolSGN6xwCDyJWpAgeQ_53LxtIvz";   // offentlig nøkkel; kan bare kalle sporing_signal
  if (navigator.doNotTrack === "1" || navigator.globalPrivacyControl) return;

  var p = new URLSearchParams(location.search);
  var kode = p.get("k");
  if (!kode || kode.length !== 24) return;
  p.delete("k");
  history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : "") + location.hash);

  function signal(type, detalj) {
    try {
      fetch(SB + "/rest/v1/rpc/sporing_signal", {
        method: "POST", keepalive: true,
        headers: { "apikey": KEY, "Authorization": "Bearer " + KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ p_kode: kode, p_type: type, p_detalj: detalj || null })
      });
    } catch (e) { /* måling skal aldri ødelegge siden */ }
  }

  // Side vist: vent til siden er synlig for en person (ikke bakgrunnsfane eller filter), og litt tid har gått.
  function sidenVist() {
    if (document.visibilityState === "visible") { setTimeout(function () { signal("side_vist"); }, 1500); return true; }
    return false;
  }
  if (!sidenVist()) {
    document.addEventListener("visibilitychange", function f() { if (sidenVist()) document.removeEventListener("visibilitychange", f); });
  }

  // Video: tell bare tid som faktisk spilles (ikke hopp i tidslinjen).
  document.querySelectorAll("video[data-sporing]").forEach(function (v) {
    var id = v.getAttribute("data-sporing"), sett = 0, sist = null, sendt = {};
    function gaaTil(type) { if (!sendt[type]) { sendt[type] = 1; signal(type, id); } }
    v.addEventListener("play", function () { gaaTil("video_start"); sist = v.currentTime; });
    v.addEventListener("pause", function () { sist = null; });
    v.addEventListener("seeking", function () { sist = null; });
    v.addEventListener("seeked", function () { if (!v.paused) sist = v.currentTime; });
    v.addEventListener("timeupdate", function () {
      if (sist === null || !v.duration) { sist = v.paused ? null : v.currentTime; return; }
      var d = v.currentTime - sist;
      if (d > 0 && d < 1.5) sett += d;
      sist = v.currentTime;
      var andel = sett / v.duration;
      if (andel >= 0.25) gaaTil("video_25");
      if (andel >= 0.50) gaaTil("video_50");
      if (andel >= 0.75) gaaTil("video_75");
      if (andel >= 0.97) gaaTil("video_100");
    });
  });
})();
