"""Build index.html (one self-contained file) from src/app.html + src/core.js."""
from pathlib import Path
root = Path(__file__).parent
app = (root / "src/app.html").read_text()
core = (root / "src/core.js").read_text().replace(
    "if(typeof module!=='undefined')module.exports",
    "if(typeof module!=='undefined'&&module.exports)module.exports")
import datetime
ver = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
(root / "index.html").write_text(app.replace("/*CORE*/", core).replace("__VERSION__", ver))
print("built index.html")
