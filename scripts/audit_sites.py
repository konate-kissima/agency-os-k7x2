#!/usr/bin/env python3
"""Note la faiblesse du site web des prospects (0 = site correct, 100 = site très faible ou en panne).
Cible : fiches avec un site, un mobile 06/07, société assez récente, encore à contacter.
DRY=1 (défaut) : rapport seulement, aucune fiche modifiée. DRY=0 : écrit siteScore, siteIssues, siteAuditAt sur la fiche.
Variables : MIN_YEAR (défaut 2019), LIMIT (défaut 0 = tout)."""
import os, re, time, datetime
import requests
from concurrent.futures import ThreadPoolExecutor
import enrich as E

DRY = os.environ.get("DRY", "1") == "1"
MIN_YEAR = int(os.environ.get("MIN_YEAR", "2019"))
LIMIT = int(os.environ.get("LIMIT", "0"))
UA = {"User-Agent": "Mozilla/5.0 (compatible; AgencyOS-audit/1.0)"}
BUILDERS = [(r"wixsite\.com|wix\.com/|X-Wix|wixstatic", "Wix"), (r"jimdofree|jimdo\.com|jimdosite", "Jimdo"), (r"webnode\.", "Webnode"),
            (r"e-monsite\.com", "e-monsite"), (r"over-blog", "Overblog"), (r"pagesperso-orange|monsite-orange|wanadoo", "hébergement Orange"),
            (r"weebly\.com", "Weebly"), (r"sitew\.(com|fr)", "Sitew"), (r"solocal|sitebuilder|pagesjaunes\.fr/.*site", "Solocal")]


def rows():
    out, off = [], 0
    while True:
        r = requests.get(E.SB + "/rest/v1/prospects", headers=E.H, params={"select": "id,data", "order": "id", "limit": "1000", "offset": str(off)}, timeout=60)
        r.raise_for_status(); page = r.json(); out += page
        if len(page) < 1000:
            return out
        off += 1000


def eligible(d):
    year = str(d.get("created_co") or "")[:4]
    return (d.get("website") and re.match(r"^0[67]", re.sub(r"\D", "", str(d.get("phone") or ""))) and year.isdigit() and int(year) >= MIN_YEAR
            and d.get("stage") in ("a_contacter", "contacte") and not d.get("optout"))


def audit(url):
    if not re.match(r"^https?://", url):
        url = "http://" + url
    issues, score = [], 0
    t0 = time.time()
    r = None; err = ""
    for attempt in range(2):
        try:
            t0 = time.time()
            r = requests.get(url, headers=UA, timeout=20, allow_redirects=True); break
        except requests.exceptions.SSLError:
            return 60, ["Certificat de sécurité invalide (le navigateur affiche un avertissement)"]
        except Exception as e:
            err = type(e).__name__; time.sleep(2)
    if r is None:
        if "InvalidURL" in err or "MissingSchema" in err:
            return 0, ["Adresse du site invalide : vérifier à la main"]
        return 0, ["Site non joignable depuis le robot (" + err + ") : vérifier à la main"]
    dt = time.time() - t0
    if r.status_code in (401, 403, 429):
        return 0, [f"Site protégé contre les robots (HTTP {r.status_code}) : vérifier à la main"]
    if r.status_code >= 400:
        return 0, [f"Réponse HTTP {r.status_code} : vérifier à la main (peut être en panne)"]
    html = r.text[:400000]; low = html.lower()
    def add(n, msg):
        nonlocal score; score += n; issues.append(msg)
    if not r.url.startswith("https://"):
        add(25, "Pas de HTTPS (navigateur : « non sécurisé »)")
    if 'name="viewport"' not in low and "name='viewport'" not in low:
        add(30, "Pas adapté au mobile")
    years = [int(y) for y in re.findall(r"(?:©|&copy;|copyright)[^<]{0,40}?((?:19|20)\d{2})", low)]
    if years and max(years) <= 2019:
        add(25 if max(years) <= 2017 else 15, f"Copyright {max(years)} : site pas mis à jour")
    for pat, name in BUILDERS:
        if re.search(pat, low) or re.search(pat, r.url.lower()):
            add(20, f"Site fait avec un outil gratuit ou ancien ({name})"); break
    if "<frameset" in low or "swfobject" in low or ".swf" in low:
        add(25, "Technologie très ancienne (frames ou Flash)")
    if re.search(r"jquery[-.]1\.\d", low):
        add(10, "Bibliothèque web ancienne (jQuery 1.x)")
    if "tel:" not in low:
        add(10, "Aucun numéro cliquable sur mobile")
    if not re.search(r"<form|mailto:|wa\.me|whatsapp", low):
        add(5, "Pas de formulaire de contact ni de demande de devis")
    if dt > 4:
        add(10, f"Chargement lent ({dt:.1f} s)")
    if len(re.sub(r"<[^>]+>", " ", html)) < 1500:
        add(10, "Page presque vide")
    return min(score, 100), issues


def main():
    todo = [x for x in rows() if eligible(x["data"])]
    if LIMIT:
        todo = todo[:LIMIT]
    print(len(todo), "sites à analyser", "(DRY, rien n'est écrit)" if DRY else "(ÉCRITURE)")
    with ThreadPoolExecutor(10) as ex:
        res = list(ex.map(lambda x: audit(x["data"]["website"]), todo))
    now = datetime.date.today().isoformat()
    rep = sorted(zip(todo, res), key=lambda z: -z[1][0])
    lines = ["# Audit des sites (score élevé = site faible)", ""]
    for x, (sc, iss) in rep:
        d = x["data"]; lines.append(f'- {sc:3d} · {d.get("name")} ({d.get("city","")}) · {d.get("website")} · création {str(d.get("created_co"))[:4]} · ' + " ; ".join(iss))
    open("site_audit_report.md", "w", encoding="utf-8").write("\n".join(lines))
    print("\n".join(lines[:32]))
    buckets = {"80+": sum(1 for _, (s, _) in rep if s >= 80), "50-79": sum(1 for _, (s, _) in rep if 50 <= s < 80), "<50": sum(1 for _, (s, _) in rep if s < 50)}
    print(buckets)
    if not DRY:
        for x, (sc, iss) in rep:
            d = x["data"]
            r = requests.patch(E.SB + "/rest/v1/prospects", headers={**E.H, "Prefer": "return=minimal"}, params={"id": "eq." + x["id"]}, json={"data": {**d, "siteScore": sc, "siteIssues": iss, "siteAuditAt": now}}, timeout=30)
            r.raise_for_status(); time.sleep(0.1)


if __name__ == "__main__":
    main()
