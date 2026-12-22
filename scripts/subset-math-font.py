"""Run python3 scripts/subset-math-font.py after npm ci with fonttools[woff].

CORE covers the home, news and publications pages. EXTRA contains the
additional normal-face characters in the Lyapunov article. The complete
upstream face still supplies every character not listed here.
"""

import json
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "node_modules/@mathjax/mathjax-newcm-font/chtml/woff2/mjx-ncm-n.woff2"
OUTPUT = ROOT / "assets/fonts/mathjax-newcm-4.1.3"
CORE = " ()+/0123456789<=>‖−≤𝐿𝑘𝑜𝜃𝜎𝜏"
EXTRA = (
    ",.:CDPS[]definrt{|}×\u0303…→↓∀∇∈∑∗√∞∣≠≡≻≼≽⊆⊗⊤⋅⋆⋯"
    "⎛⎜⎝⎞⎟⎠⎡⎢⎣⎤⎥⎦⎧⎨⎩⎫⎬⎭⟨⟩⟹⟺⩽⩾"
    "𝐳𝐴𝐷𝐹𝐺𝐻𝐼𝐽𝑀𝑃𝑄𝑆𝑍𝑎𝑑𝑓𝑔𝑖𝑗𝑚𝑛𝑝𝑞𝑟𝑥𝑦𝑧𝒌𝛼𝛽𝛾𝜀𝜆𝜇𝜌𝜶𝜷𝜸𝝀𝝉𝟏"
)


def write_subset(label, characters):
    font = TTFont(SOURCE, recalcBBoxes=False, recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = ["*"]
    options.name_languages = ["*"]
    options.name_legacy = True
    options.no_subset_tables.append("ltag")
    generator = subset.Subsetter(options)
    generator.populate(text=characters)
    generator.subset(font)

    # Keep upstream attribution but distinguish the derived fonts by name.
    family = f"SiteMath-{label}"
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6, 16):
            name = record.toUnicode().replace("mjx-ncm-n", family)
            record.string = name.encode(record.getEncoding())
    cff = font["CFF "].cff
    cff.fontNames[0] = f"{family}-Regular"
    cff.topDictIndex[0].FamilyName = family
    cff.topDictIndex[0].FullName = f"{family} Regular"
    font.save(OUTPUT / f"site-{label}.woff2")
    return ",".join(f"U+{point:X}" for point in sorted(font.getBestCmap()))


if __name__ == "__main__":
    faces = {"core": write_subset("core", CORE), "extra": write_subset("extra", EXTRA)}
    (OUTPUT / "subsets.json").write_text(json.dumps(faces, indent=2) + "\n", encoding="utf-8")
