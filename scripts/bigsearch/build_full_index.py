"""
Builds the LARGE demo index for BigSearchServer from everything usable on disk.

What is real vs derived
-----------------------
REAL, full-corpus postings (81,433 documents: 48,148 web pages + 33,285 CORD-19 papers):
  * Barrels/Sample/0.msgpack, 1.msgpack   -> ~51.7k numeric terms ("0" .. "14388881" ...)
  * Ranking Scripts/word_cache.msgpack    -> 87 hot query words (of, the, machine, learning, pakistan, ...)
REAL, full-text postings for ONLY 200 documents (100 web samples + 100 CORD-19 samples), produced with
  the server's own FileHandler (same as build_demo_index.py).
DERIVED (title / URL-slug index) for the remaining documents, because the raw HTML/JSON corpus is gone:
  * CORD-19 papers: tokens of the real paper title (metadata_cleaned.csv), hit counter = "golden zone".
  * Web pages: tokens of the URL slug (the Wikipedia article title for en.wikipedia.org URLs), path tokens
    and domain tokens, hit counter = title / in_url / in_domain.
Words that already have a complete real postings list (barrels 0/1 + word_cache) are NOT re-derived.

Output (server layout, under <server_dir>/data):
  mem_barrels/barrel_<id>/{postings.bin,offsets.json}, barrels/barrels_index.json,
  mappings/{ind_to_url,docid_to_title,rps_info}.json, rankings/page_rank_dict.json (decile 1-10),
  engine_state.json, autocomplete/autocomplete_trie.msgpack (pruned to indexed vocabulary).
Existing citation_ranks.json / domain_rank_dict.json in data/rankings are reused untouched.
The original data/ is copied to <server_dir>/data_backup_original/ first (once).

Usage:
    python build_full_index.py <server_dir> <bigsearch_repo_dir>
"""
import csv, gc, json, os, re, shutil, sys, tempfile, zlib
from collections import defaultdict
from urllib.parse import urlparse, unquote, parse_qs

import msgpack
import numpy as np
import ormsgpack
import orjson

server_dir, repo = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
sys.path.insert(0, server_dir)
os.chdir(server_dir)
from FileHandler.file_handler import FileHandler  # noqa: E402

tok = FileHandler.normalize_and_tokenize
N_BARRELS = 16
data = os.path.join(server_dir, "data")

# ------------------------------------------------------------------------------------------------
# 0. backup (once), then clean the dirs we regenerate
# ------------------------------------------------------------------------------------------------
backup = os.path.join(server_dir, "data_backup_original")
if not os.path.exists(backup):
    shutil.copytree(data, backup, ignore=shutil.ignore_patterns("temp"))
    print("backed up original data ->", backup)
for d in ("mem_barrels", "barrels", "mappings", "semantic", "models", "uploads"):
    shutil.rmtree(os.path.join(data, d), ignore_errors=True)
    os.makedirs(os.path.join(data, d), exist_ok=True)
for stale in ("word_cache.msgpack",):  # server-side runtime cache, stale after a rebuild
    p = os.path.join(data, stale)
    if os.path.exists(p):
        os.remove(p)


# ------------------------------------------------------------------------------------------------
# barrel writer (streams blobs straight to disk)
# ------------------------------------------------------------------------------------------------
class BarrelWriter:
    def __init__(self):
        self.files, self.offsets, self.cursor, self.count = {}, {}, {}, {}
        self.index = {}  # word -> [barrel, idx]
        for b in range(N_BARRELS):
            bdir = os.path.join(data, "mem_barrels", f"barrel_{b}")
            os.makedirs(bdir, exist_ok=True)
            self.files[b] = open(os.path.join(bdir, "postings.bin"), "wb")
            self.offsets[b], self.cursor[b], self.count[b] = {}, 0, 0

    def add(self, word, postings):
        if word in self.index or not postings:
            return False
        b = zlib.crc32(word.encode("utf-8", "surrogatepass")) % N_BARRELS
        blob = ormsgpack.packb(postings)
        self.files[b].write(blob)
        idx = self.count[b]
        self.offsets[b][str(idx)] = [self.cursor[b], len(blob)]
        self.cursor[b] += len(blob)
        self.count[b] += 1
        self.index[word] = [b, idx]
        return True

    def close(self):
        for b in range(N_BARRELS):
            self.files[b].close()
            with open(os.path.join(data, "mem_barrels", f"barrel_{b}", "offsets.json"), "w") as f:
                json.dump(self.offsets[b], f)
        with open(os.path.join(data, "barrels", "barrels_index.json"), "wb") as f:
            f.write(orjson.dumps(self.index))


bw = BarrelWriter()

# ------------------------------------------------------------------------------------------------
# 1. document maps
# ------------------------------------------------------------------------------------------------
ind_to_url = json.load(open(os.path.join(repo, "Data", "ind_to_url.json"), encoding="utf-8"))
rps_info = {}  # paper id -> [title, url]
with open(os.path.join(repo, "Data", "Cord 19", "metadata_cleaned.csv"), encoding="utf-8", newline="") as f:
    for row in csv.DictReader(f):
        if row["id"].isdigit():
            rps_info[row["id"]] = [row["title"].strip(), row["url"]]
print(f"{len(ind_to_url)} web docs, {len(rps_info)} papers")

# ------------------------------------------------------------------------------------------------
# 2. real full-text hitlists for the 200 sample docs (server FileHandler)
# ------------------------------------------------------------------------------------------------
html_dir = os.path.join(repo, "Data", "Files", "raw", "sample")
json_dir = os.path.join(repo, "Data", "Cord 19", "document_parses", "pdf_json", "sample")
sample_post = defaultdict(list)  # word -> [hitlist]
sample_html, sample_json = {}, set()
docid_to_title = {}
tmp = tempfile.mkdtemp()
for fn in sorted(os.listdir(html_dir)):
    if not fn.endswith(".html"):
        continue
    n = fn[:-5]
    path = os.path.join(tmp, f"H{n}.html")
    shutil.copyfile(os.path.join(html_dir, fn), path)
    try:
        hl, title, meta, _ = FileHandler.process_html_file(path, ind_to_url.get(n, ""), f"H{n}")
    except Exception as e:
        print("skip html", n, e)
        continue
    for w, h in hl.items():
        sample_post[w].append(h)
    sample_html[n] = True
    docid_to_title[n] = [title.strip() or None, meta]
for fn in sorted(os.listdir(json_dir)):
    if not fn.endswith(".json"):
        continue
    n = fn[:-5]
    path = os.path.join(tmp, f"P{n}.json")
    shutil.copyfile(os.path.join(json_dir, fn), path)
    try:
        hl = FileHandler.process_json_file(path)
    except Exception as e:
        print("skip json", n, e)
        continue
    for w, h in hl.items():
        sample_post[w].append(h)
    sample_json.add(n)
shutil.rmtree(tmp, ignore_errors=True)
print(f"sample docs: {len(sample_html)} html + {len(sample_json)} papers, {len(sample_post)} terms")

# ------------------------------------------------------------------------------------------------
# 3. COMPLETE real postings: word_cache (streamed) + numeric barrels 0/1 (streamed)
# ------------------------------------------------------------------------------------------------
complete_words = set()

with open(os.path.join(repo, "Ranking Scripts", "word_cache.msgpack"), "rb") as f:
    up = msgpack.Unpacker(f, raw=False, max_buffer_size=0)
    n_top = up.read_map_header()
    for _ in range(n_top):
        key = up.unpack()
        if key == "cache":
            for _ in range(up.read_map_header()):
                w = up.unpack()
                postings = up.unpack()
                if bw.add(w, postings):
                    complete_words.add(w)
        else:
            up.skip()
print("word_cache words:", len(complete_words))

# lexicon index for barrels 0 and 1 only
bi = orjson.loads(open(os.path.join(repo, "Barrels", "Sample", "barrels_index.json"), "rb").read())
want = {0: {}, 1: {}}
for w, (b, i) in bi.items():
    if b in want:
        want[b][i] = w
del bi
gc.collect()
n_num = 0
for b in (0, 1):
    with open(os.path.join(repo, "Barrels", "Sample", f"{b}.msgpack"), "rb") as f:
        up = msgpack.Unpacker(f, raw=False, max_buffer_size=0)
        for i in range(up.read_array_header()):
            postings = up.unpack()
            w = want[b].get(i)
            if w is not None and w not in complete_words and bw.add(w, postings):
                complete_words.add(w)
                n_num += 1
    del want[b]
print("numeric barrel terms:", n_num)

# ------------------------------------------------------------------------------------------------
# 4. DERIVED title/URL index for non-sample docs  +  real sample postings for incomplete words
# ------------------------------------------------------------------------------------------------
SKIP_LABELS = {"www", "com", "org", "net", "edu", "gov", "co", "uk", "io", "pk", "en", "html", "htm", "ac", "in"}
EXTS = re.compile(r"\.(html?|php|aspx?|shtml|jsp|cms|pdf)$", re.I)
derived = defaultdict(list)


def good_tok(t):
    return 1 < len(t) <= 30 and not (t.isdigit() and len(t) > 6) and not (len(t) >= 16 and re.fullmatch(r"[0-9a-f]+", t))


def host_of(url):
    return urlparse(url).netloc.lower().removeprefix("www.")


def web_slug(url):
    """Readable title text derived from a URL (Wikipedia: the article title)."""
    u = urlparse(url)
    host = u.netloc.lower()
    path = unquote(u.path)
    if "wikipedia.org" in host or "wiktionary.org" in host or "wikimedia.org" in host:
        if path.startswith("/wiki/"):
            return path[6:].replace("_", " ")
        q = parse_qs(u.query).get("title")
        if q:
            return q[0].replace("_", " ")
    segs = [s for s in path.split("/") if s]
    for seg in reversed(segs):
        seg = EXTS.sub("", seg)
        words = re.split(r"[-_+ ]+", seg)
        letters = [w for w in words if re.search(r"[A-Za-z\u0080-￿]", w) and len(w) < 40]
        if len(letters) >= 1 and sum(len(w) for w in letters) >= 3:
            txt = " ".join(w for w in words if not (w.isdigit() and len(w) > 4))
            return txt.strip()
    return ""


def nice_title(slug, url):
    host = host_of(url)
    if "wikipedia.org" in host and slug:
        return f"{slug} - Wikipedia"
    if "wiktionary.org" in host and slug:
        return f"{slug} - Wiktionary"
    if not slug:
        return host
    if slug == slug.lower():
        slug = slug.title()
    return f"{slug} | {host}"


n_derived_web = 0
for n, url in ind_to_url.items():
    if n in sample_html:
        continue
    slug = web_slug(url)
    docid_to_title[n] = [nice_title(slug, url), ""]
    title_toks = [t for t in tok(slug)] if slug else []
    host_toks = [t for t in tok(host_of(url).replace(".", " ")) if t not in SKIP_LABELS]
    path_toks = []
    for seg in urlparse(url).path.split("/"):
        path_toks += tok(unquote(EXTS.sub("", seg)))
    info = {}  # token -> [positions, n_title, in_domain, in_url, n_total]
    for p, t in enumerate(title_toks[:40]):
        if good_tok(t):
            e = info.setdefault(t, [[], 0, 0, 1, 0])
            e[0].append(p)
            e[1] += 1
            e[4] += 1
    for p, t in enumerate(path_toks[:40]):
        if good_tok(t) and t not in info:
            info[t] = [[30 + p], 0, 0, 1, 1]
    for t in host_toks[:6]:
        if good_tok(t):
            e = info.setdefault(t, [[0], 0, 0, 0, 0])
            e[2] = 1
            e[4] += 1
    for t, (pos, nt, dom, inurl, tot) in info.items():
        if t in complete_words:
            continue
        derived[t].append([f"H{n}", pos[:15], [nt, 0, 0, max(tot, 1), 0, dom, inurl, 400]])
    n_derived_web += 1

n_derived_rp = 0
for n, (title, _url) in rps_info.items():
    if n in sample_json:
        continue
    toks = tok(title)[:60]
    info = {}
    for p, t in enumerate(toks):
        if good_tok(t):
            info.setdefault(t, []).append(p)
    for t, pos in info.items():
        if t in complete_words:
            continue
        derived[t].append([f"P{n}", pos[:15], [len(pos), 0, 0, len(pos), 3000]])
    n_derived_rp += 1
print(f"derived: {n_derived_web} web docs, {n_derived_rp} papers, {len(derived)} distinct terms")

# real sample hitlists first, then derived hits for everything else
n_mixed = 0
for w, hl in sample_post.items():
    if w in complete_words:
        continue
    bw.add(w, hl + derived.pop(w, []))
    n_mixed += 1
for w in list(derived):
    bw.add(w, derived.pop(w))
bw.close()
vocab = set(bw.index)
print(f"barrels written: {len(vocab)} terms in {N_BARRELS} barrels")
gc.collect()

# ------------------------------------------------------------------------------------------------
# 5. mappings, state
# ------------------------------------------------------------------------------------------------
for n, v in list(docid_to_title.items()):
    if not v[0]:
        docid_to_title[n] = [nice_title(web_slug(ind_to_url.get(n, "")), ind_to_url.get(n, "")), v[1]]
mp = os.path.join(data, "mappings")
json.dump(ind_to_url, open(os.path.join(mp, "ind_to_url.json"), "w", encoding="utf-8"))
json.dump(docid_to_title, open(os.path.join(mp, "docid_to_title.json"), "w", encoding="utf-8"))
json.dump(rps_info, open(os.path.join(mp, "rps_info.json"), "w", encoding="utf-8"))
json.dump(
    {"last_html_id": len(ind_to_url), "last_json_id": len(rps_info),
     "total_documents": len(ind_to_url) + len(rps_info)},
    open(os.path.join(data, "engine_state.json"), "w"),
)

# ------------------------------------------------------------------------------------------------
# 6. PageRank -> decile 1-10 (same scale as domain_rank_dict / citation_ranks)
# ------------------------------------------------------------------------------------------------
ids, vals = [], []
with open(os.path.join(repo, "Page Rank Results", "page_rank_output.csv"), newline="") as f:
    for row in csv.reader(f):
        try:
            ids.append(int(row[0]))
            vals.append(float(row[1]))
        except (ValueError, IndexError):
            pass
ids = np.array(ids)
vals = np.array(vals)
edges = np.percentile(vals, np.arange(10, 100, 10))
page_rank = {}
for i, v in zip(ids.tolist(), vals.tolist()):
    url = ind_to_url.get(str(i))
    if url is not None:
        page_rank[url] = int(np.searchsorted(edges, v, side="right")) + 1
json.dump(page_rank, open(os.path.join(data, "rankings", "page_rank_dict.json"), "w", encoding="utf-8"))
print("page_rank entries:", len(page_rank))
del ids, vals

# ------------------------------------------------------------------------------------------------
# 7. autocomplete trie pruned to the indexed vocabulary
# ------------------------------------------------------------------------------------------------
trie_path = os.path.join(data, "autocomplete", "autocomplete_trie.msgpack")
src = os.path.join(backup, "autocomplete", "autocomplete_trie.msgpack")
sys.setrecursionlimit(20000)
root = msgpack.unpackb(open(src, "rb").read(), raw=False)
kept = 0


def prune(node):
    global kept
    ch = node.get("c", {})
    for k in list(ch):
        if prune(ch[k]):
            del ch[k]
    if node.get("w") and node["w"] not in vocab:
        node["w"] = None
        node.pop("tf", None)
    elif node.get("w"):
        kept += 1
    return not ch and not node.get("w")


prune(root)
open(trie_path, "wb").write(msgpack.packb(root, use_bin_type=True))
print("trie words kept:", kept)
print("DONE")
