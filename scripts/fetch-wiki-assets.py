import json
import os
import re
import urllib.request
from io import BytesIO
from PIL import Image, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARTICLES_PATH = r"C:\Users\aradw\.gemini\antigravity-cli\brain\eed80a50-ad1d-43ae-b48c-ec216dc918d8\scratch\ikwiki_articles.json"

SKINS_DIR = os.path.join(ROOT, "public", "images", "skins")
ICONS_DIR = os.path.join(ROOT, "public", "images", "icons")
TOK_DIR = os.path.join(ROOT, "public", "images", "tok")
os.makedirs(SKINS_DIR, exist_ok=True)
os.makedirs(ICONS_DIR, exist_ok=True)
os.makedirs(TOK_DIR, exist_ok=True)

HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}


def slugify(s: str) -> str:
    s = re.sub(r"\([^)]*\)", "", s).strip().lower()
    s = re.sub(r"[^a-z0-9]+", "_", s).strip("_")
    return s


def download_image(url: str) -> Image.Image | None:
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        data = urllib.request.urlopen(req, timeout=12).read()
        return Image.open(BytesIO(data)).convert("RGBA")
    except Exception as e:
        print(f"  WARN failed {url}: {e}")
        return None


def enhance_icon(im: Image.Image, size: int = 128) -> Image.Image:
    work = im.convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    rgb = work.convert("RGB").filter(ImageFilter.UnsharpMask(radius=1.0, percent=105, threshold=3))
    rgb = ImageEnhance.Contrast(rgb).enhance(1.04)
    return rgb


def main():
    with open(ARTICLES_PATH, "r", encoding="utf-8") as f:
        articles = json.load(f)

    # 1. Castle Skins
    skin_arts = [a for a in articles if any("Castle Skins" in c for c in a.get("categories", []))]
    saved_skins = 0
    for a in skin_arts:
        imgs = re.findall(r"https?://[^\s)\"']+\.(?:png|jpg|jpeg|webp)", a["content"], re.I)
        if not imgs:
            continue
        slug = slugify(a["title"])
        out_path = os.path.join(SKINS_DIR, f"{slug}.png")
        if os.path.exists(out_path):
            saved_skins += 1
            continue
        im = download_image(imgs[0])
        if im:
            w, h = im.size
            if w > 560:
                nh = int(h * (560 / w))
                im = im.resize((560, nh), Image.Resampling.LANCZOS)
            im.convert("RGB").save(out_path, "PNG", optimize=True)
            saved_skins += 1
            print(f"[skin] {a['title']} -> {slug}.png ({im.size})")
    print(f"Total castle skins saved: {saved_skins}")

    # 2. Key missing item icons from ik-wiki
    item_urls = {
        "cold_coin": "https://ik-wiki.com/wp-content/uploads/2023/04/image-2-edited.png",
        "legion_mark": "https://ik-wiki.com/wp-content/uploads/2023/04/image-3.png",
        "crimson_moonlight": "https://ik-wiki.com/wp-content/uploads/2024/01/image-85.png",
    }
    for slug, url in item_urls.items():
        out_path = os.path.join(ICONS_DIR, f"{slug}.png")
        im = download_image(url)
        if im:
            w, h = im.size
            # Center square crop if wide
            if w > h * 1.2:
                side = min(w, h)
                x0 = (w - side) // 2
                im = im.crop((x0, 0, x0 + side, side))
            enhance_icon(im, 128).save(out_path, "PNG", optimize=True)
            print(f"[item] {slug}.png ({w}x{h} -> 128x128)")

    # 3. Missing ToK skill icons from ik-wiki (only square/near-square or top-left icon crops)
    tok_arts = [a for a in articles if "All Tower of Knowledge skills" in a.get("categories", [])]
    saved_tok = 0
    for a in tok_arts:
        if a["title"] == "All Tower of Knowledge skills":
            continue
        title_clean = re.sub(r"^How\s+|Works.*$|\(legendary\)|\(as of [^)]+\)|\(\d+\.\d+\.\d+\)", "", a["title"], flags=re.I).strip()
        slug = slugify(title_clean)
        if not slug or len(slug) > 36:
            continue
        out_path = os.path.join(TOK_DIR, f"{slug}.png")
        if os.path.exists(out_path):
            continue
        imgs = re.findall(r"https?://[^\s)\"']+\.(?:png|jpg|jpeg|webp)", a["content"], re.I)
        # Prefer smaller / square-ish images in the article
        chosen = None
        for u in imgs:
            im = download_image(u)
            if not im:
                continue
            w, h = im.size
            if 0.7 <= (w / max(1, h)) <= 1.4 and w <= 450:
                chosen = im
                break
        if chosen:
            enhance_icon(chosen, 128).save(out_path, "PNG", optimize=True)
            saved_tok += 1
            print(f"[tok] {slug}.png")
    print(f"New ToK icons saved: {saved_tok}")


if __name__ == "__main__":
    main()
