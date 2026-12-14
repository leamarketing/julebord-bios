# Kontroll av en LIVE påmeldingsside: finner siden og databasen den peker på, og tester at hver
# databasefunksjon siden kaller faktisk finnes og svarer. Skriver ingenting i databasen.
# Bruk: python sjekk_live.py <side-url> [PREFIKS]   f.eks. python sjekk_live.py https://leamarketing.github.io/julebord-bios/ julebord_bios
# Avslutter med kode 1 og skriver "FEIL:" hvis noe mangler. Kjør etter HVER sammenslåing og daglig fram til arrangementet.
import sys, re, json, urllib.request, urllib.error
side = sys.argv[1].rstrip("/") + "/"
def hent(u, data=None, hdr=None):
    r = urllib.request.Request(u, data=data, headers=hdr or {})
    try:
        with urllib.request.urlopen(r, timeout=30) as f: return f.status, f.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e: return e.code, e.read().decode("utf-8", "replace")
feil = []
st, html = hent(side)
if st != 200: sys.exit("FEIL: siden svarer " + str(st))
js = re.search(r'src="([^"]*supabase-public\.js[^"]*)"', html)
st, cfg = hent(side + js.group(1).split("?")[0]) if js else (0, "")
url = re.search(r'url:\s*"([^"]+)"', cfg); key = re.search(r'publishable:\s*"([^"]+)"', cfg)
if not (url and key): sys.exit("FEIL: fant ikke databasetilkoblingen på siden")
url, key = url.group(1), key.group(1)
hdr = {"apikey": key, "Authorization": "Bearer " + key, "Content-Type": "application/json"}
funks = sorted(set(re.findall(r'rpc/([a-z0-9_]+)', html + (hent(side + "styre.html")[1] if True else ""))))
# trygge testkall (ingen skriving): ugyldige verdier som avvises før noe lagres
trygt = {
  "meld_pa": {"p_navn": "", "p_telefon": "", "p_epost": "", "p_tilhorighet": "", "p_antall": 0, "p_hilsen": ""},
  "liste": {"p_kode": "feil-kode-test"},
  "status": {},
}
for f in funks:
    nøkkel = next((k for k in trygt if f.endswith("_" + k)), None)
    if nøkkel is None:
        print("hoppet over (ikke trygt å teste uten skriving):", f); continue
    st, svar = hent(url + "/rest/v1/rpc/" + f, json.dumps(trygt[nøkkel]).encode(), hdr)
    if st == 404 or "PGRST202" in svar: feil.append(f + " FINNES IKKE i databasen (databasefilen er ikke kjørt?)")
    elif nøkkel == "status":
        try:
            d = json.loads(svar); assert isinstance(d.get("igjen"), int) and "stengt" in d
            print("ok", f, svar.strip())
        except Exception: feil.append(f + " gir uventet svar: " + svar[:120])
    else: print("ok", f, "(finnes, svarte", st, ")")
if feil:
    print("FEIL:"); [print(" -", x) for x in feil]; sys.exit(1)
print("ALT OK")
