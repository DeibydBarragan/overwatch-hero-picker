"""Verifica los filtros de Blizzard y prepara un candidato sin sobrescribir el catálogo."""
import datetime
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from urllib.request import urlopen


class Rates(HTMLParser):
    def __init__(self):
        super().__init__()
        self.filters = []
        self.rows = []

    def handle_starttag(self, tag, attrs):
        meta = dict(attrs)
        if tag == "option" and "selected" in meta:
            self.filters.append(meta["value"])
        if tag == "blz-data-table" and "allrows" in meta:
            self.rows = json.loads(meta["allrows"])


def read_table(url, ids):
    parsed = urlparse(url)
    if parsed.scheme != "https" or parsed.hostname != "overwatch.blizzard.com":
        raise ValueError("Fuente incorrecta")
    expected = ["All", "PC", "1", "All", parse_qs(parsed.query)["map"][0], "Americas"]
    table = Rates()
    with urlopen(url, timeout=30) as response:
        table.feed(response.read().decode())
    if table.filters != expected:
        raise ValueError((table.filters, expected))
    result = {}
    for row in table.rows:
        n = row["cells"]["winrate"]
        if isinstance(n, (float, int)) and 0 <= n <= 100:
            result[row["id"]] = {"win": n}
    if set(result) != ids:
        raise ValueError("Revisar lista o datos ausentes", ids.symmetric_difference(result))
    return result


if __name__ == "__main__":
    data = Path(__file__).resolve().parents[1] / "src" / "data"
    stats = json.loads((data / "stats5.json").read_text(encoding="utf8"))
    roster = json.loads((data / "heroes.json").read_text(encoding="utf8"))
    snapshot = datetime.date.today().isoformat()
    for name, record in stats["maps"].items():
        print(name, flush=True)
        record["values"] = read_table(record["source"], {h["id"] for h in roster})
    stats["date"] = snapshot
    target = data.parents[1] / "tmp" / ("stats5-" + snapshot + ".json")
    target.parent.mkdir(exist_ok=True)
    target.write_text(json.dumps(stats, indent=2, ensure_ascii=False) + "\n", encoding="utf8")
    print(target)
