"""Reusable image crop & detail-enhancement pipeline for IK-Assistant.

Processes full-resolution screenshots placed under raw-assets/:
  - raw-assets/tok/        -> public/images/tok/*.png (unmasked HD squares for CSS circle frames)
  - raw-assets/portraits/  -> public/images/portraits/*.png (hero portrait cards)
  - raw-assets/artifacts/  -> public/images/artifacts/*.png
  - raw-assets/currencies/ -> public/images/icons/*.png

Usage:
  python scripts/process-assets.py [--only tok|portraits|artifacts|currencies|all]
"""

import argparse
import math
import os
import cv2
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, "raw-assets")
PUBLIC_IMAGES = os.path.join(ROOT, "public", "images")


def enhance_image(im: Image.Image, target_size: tuple[int, int] | None = None) -> Image.Image:
    """Apply subtle game-art sharpening and contrast balance without distortion."""
    work = im.convert("RGB")
    if target_size and work.size != target_size:
        work = work.resize(target_size, Image.Resampling.LANCZOS)
    work = work.filter(ImageFilter.UnsharpMask(radius=1.1, percent=110, threshold=3))
    work = ImageEnhance.Contrast(work).enhance(1.04)
    work = ImageEnhance.Color(work).enhance(1.05)
    return work


# Locked 4800x2160 uncropped grid column X coordinates & approximate Y coordinates
TOK_SPECS_4800 = {
    "tok29-31.jpeg": [
        (0, 412, "will_of_angels.png"),
        (1, 412, "life_link.png"),
        (2, 412, "cleave.png"),
        (0, 914, "adrenaline_rush.png"),
        (1, 914, "garrote.png"),
        (2, 914, "fire_nova.png"),
        (0, 1336, "iron_will.png"),
        (0, 1838, "afterimage.png"),
        (1, 1838, "toxin_nova.png"),
        (2, 1838, "defense_blessing.png"),
    ],
    "tok25-28.jpeg": [
        (0, 445, "heavenly_thunder.png"),
        (1, 445, "fighting_master.png"),
        (0, 952, "physical_shield.png"),
        (1, 952, "anger.png"),
        (2, 952, "absorb.png"),
        (0, 1463, "magical_shield.png"),
        (1, 1463, "chaotic_blade.png"),
        (0, 1973, "agile.png"),
        (1, 1973, "retaliate.png"),
        (2, 1973, "chase.png"),
    ],
    "tok20-24.jpeg": [
        (0, 445, "rage.png"),
        (1, 445, "concentration.png"),
        (0, 947, "root.png"),
        (1, 947, "precision.png"),
        (2, 947, "penance.png"),
        (0, 1439, "stray_arrow.png"),
        (1, 1439, "combo.png"),
        (2, 1439, "dominate.png"),
        (0, 1852, "ignite.png"),
    ],
    "tok1-15.jpeg": [
        (0, 412, "support.png"),
        (1, 412, "grace.png"),
        (2, 412, "silence.png"),
        (0, 909, "meteor.png"),
        (1, 909, "instigation.png"),
        (0, 1397, "hold_fast.png"),
        (1, 1397, "fortify.png"),
        (2, 1397, "thump.png"),
        (0, 1898, "onslaught.png"),
        (1, 1898, "wisdom.png"),
    ],
}

COL_X_4800 = {0: 946, 1: 2078, 2: 3212}


def refine_y_4800(px, w: int, h: int, cx: int, cy0: int, scale: float) -> int:
    # Measure symmetric inner edge drop-off along top/bottom ring (radius ~120 inside vs ~134 dark gap)
    best_score = -10**9
    best_y = cy0
    r_in = int(round(118 * scale))
    r_out = int(round(134 * scale))
    search_span = int(round(36 * scale))
    step = max(2, int(round(2 * scale)))
    angles = [math.radians(a) for a in (-75, -45, -15, 15, 45, 75, 105, 135, 165)]
    for dy in range(-search_span, search_span + 1, step):
        cy = cy0 + dy
        score = 0
        for ang in angles:
            xi = int(round(cx + r_in * math.cos(ang)))
            yi = int(round(cy + r_in * math.sin(ang)))
            xo = int(round(cx + r_out * math.cos(ang)))
            yo = int(round(cy + r_out * math.sin(ang)))
            if 0 <= xi < w and 0 <= yi < h and 0 <= xo < w and 0 <= yo < h:
                score += sum(px[xi, yi]) - sum(px[xo, yo])
        if score > best_score:
            best_score = score
            best_y = cy
    return best_y


def process_tok():
    tok_raw = os.path.join(RAW_DIR, "tok")
    tok_out = os.path.join(PUBLIC_IMAGES, "tok")
    os.makedirs(tok_out, exist_ok=True)
    if not os.path.isdir(tok_raw):
        print("No raw-assets/tok directory found.")
        return 0

    count = 0
    for fname, items in TOK_SPECS_4800.items():
        path = os.path.join(tok_raw, fname)
        if not os.path.exists(path):
            continue
        im = Image.open(path).convert("RGB")
        w, h = im.size
        scale = w / 4800.0
        px = im.load()
        half_side = int(round(132 * scale))  # Slightly wider square so zero ring clipping
        # Compute median refined cy per logical row (all items with same cy0 share exact same Y!)
        row_ys: dict[int, list[int]] = {}
        for col_idx, cy0, _ in items:
            cx = int(round(COL_X_4800[col_idx] * scale))
            y_found = refine_y_4800(px, w, h, cx, int(round(cy0 * scale)), scale)
            row_ys.setdefault(cy0, []).append(y_found)
        locked_row_y = {cy0: int(round(sum(ys) / len(ys))) for cy0, ys in row_ys.items()}

        for col_idx, cy0, out_name in items:
            cx = int(round(COL_X_4800[col_idx] * scale))
            cy = locked_row_y[cy0]
            crop = im.crop((cx - half_side, cy - half_side, cx + half_side, cy + half_side))
            polished = enhance_image(crop, target_size=(192, 192))
            polished.save(os.path.join(tok_out, out_name), "PNG", optimize=True)
            count += 1
    print(f"[tok] Processed {count} crisp 192x192 unmasked squares -> {tok_out}")
    return count


def trim_uniform_border(im: Image.Image, tolerance: int = 28, trim_dark: bool = False) -> Image.Image:
    """Trim uniform white (or optionally dark screenshot) outer margins cleanly."""
    rgb = im.convert("RGB")
    px = rgb.load()
    w, h = rgb.size
    corners = [px[4, 4], px[w - 5, 4], px[4, h - 5], px[w - 5, h - 5]]
    white_corners = [c for c in corners if c[0] > 235 and c[1] > 235 and c[2] > 235]

    if white_corners:
        bg = tuple(sum(c[i] for c in white_corners) // len(white_corners) for i in range(3))

        def is_bg(rgb_t):
            return (
                abs(rgb_t[0] - bg[0]) <= tolerance
                and abs(rgb_t[1] - bg[1]) <= tolerance
                and abs(rgb_t[2] - bg[2]) <= tolerance
            )

        edge_thresh = 0.65
        pad = 4
    elif trim_dark:
        dark_corners = [c for c in corners if (sum(c) / 3.0) < 82]
        if len(dark_corners) < 3:
            return im

        def is_bg(rgb_t):
            return (sum(rgb_t) / 3.0) < 85

        edge_thresh = 0.72
        pad = 2
    else:
        return im

    left = 0
    while left < w // 4:
        bg_frac = sum(1 for y in range(0, h, 4) if is_bg(px[left, y])) / (h / 4)
        if bg_frac < edge_thresh:
            break
        left += 1

    right = w - 1
    while right > (3 * w) // 4:
        bg_frac = sum(1 for y in range(0, h, 4) if is_bg(px[right, y])) / (h / 4)
        if bg_frac < edge_thresh:
            break
        right -= 1

    top = 0
    while top < h // 4:
        bg_frac = sum(1 for x in range(0, w, 4) if is_bg(px[x, top])) / (w / 4)
        if bg_frac < edge_thresh:
            break
        top += 1

    bottom = h - 1
    while bottom > (3 * h) // 4:
        bg_frac = sum(1 for x in range(0, w, 4) if is_bg(px[x, bottom])) / (w / 4)
        if bg_frac < edge_thresh:
            break
        bottom -= 1

    actual_pad = pad if (left > 0 or right < w - 1 or top > 0 or bottom < h - 1) else 0
    return im.crop((
        min(left + actual_pad, w // 4),
        min(top + actual_pad, h // 4),
        max(right + 1 - actual_pad, (3 * w) // 4),
        max(bottom + 1 - actual_pad, (3 * h) // 4),
    ))


def remove_affection_badge(im: Image.Image) -> tuple[Image.Image, bool]:
    """Detect and inpaint the in-game red crystal + digit affection pill on raw screenshots."""
    bgr = cv2.cvtColor(np.array(im.convert("RGB")), cv2.COLOR_RGB2BGR)
    h, w, _ = bgr.shape
    roi_y0, roi_y1 = int(h * 0.68), int(h * 0.85)
    roi_x0, roi_x1 = int(w * 0.15), int(w * 0.55)
    roi = bgr[roi_y0:roi_y1, roi_x0:roi_x1]
    b, g, r = cv2.split(roi)
    red_bin = ((r.astype(int) - np.maximum(g, b).astype(int)) > 55).astype(np.uint8) * 255
    n_labels, labels, stats, _ = cv2.connectedComponentsWithStats(red_bin)

    best = None
    min_dim = max(8, int(round(min(w, h) * 0.025)))
    min_area = max(60, int(round((w * h) * 0.00045)))
    for lbl in range(1, n_labels):
        lx, ly, lw, lh, area = stats[lbl]
        if area < min_area or lw < min_dim or lh < min_dim:
            continue
        aspect = lw / max(1, lh)
        if 0.6 <= aspect <= 1.6 and lw <= w * 0.20 and lh <= h * 0.15:
            if best is None or area > best[4]:
                best = (lx, ly, lw, lh, area, lbl)

    if best is None:
        return im, False

    lx, ly, lw, lh, _, lbl = best
    gx0, gy0 = roi_x0 + lx, roi_y0 + ly

    # Verify typical gem horizontal anchor (~0.22w .. 0.44w) to avoid false hits on hero armor
    gem_cx = (gx0 + lw / 2.0) / w
    gem_cy = (gy0 + lh / 2.0) / h
    if not (0.20 <= gem_cx <= 0.46 and 0.70 <= gem_cy <= 0.83):
        return im, False

    mask = np.zeros((h, w), dtype=np.uint8)
    dil = max(5, int(round(lw * 0.22)))
    if dil % 2 == 0:
        dil += 1
    gem_mask = cv2.dilate((labels == lbl).astype(np.uint8) * 255, np.ones((dil, dil), np.uint8), iterations=1)
    mask[roi_y0:roi_y1, roi_x0:roi_x1] = gem_mask

    # Rounded capsule pill directly to the right of the red gem (covers number + dark shadow pill)
    px0 = gx0 + int(lw * 0.45)
    px1 = min(w - int(w * 0.10), gx0 + int(lw * 3.12))
    py0 = gy0 + max(2, int(lh * 0.22))
    py1 = gy0 + int(lh * 0.88)
    if px1 > px0 + 4 and py1 > py0 + 4:
        rad = max(4, (py1 - py0) // 2)
        cv2.rectangle(mask, (px0 + rad, py0), (px1 - rad, py1), 255, -1)
        cv2.circle(mask, (px0 + rad, (py0 + py1) // 2), rad, 255, -1)
        cv2.circle(mask, (px1 - rad, (py0 + py1) // 2), rad, 255, -1)

    cleaned = cv2.inpaint(bgr, mask, 5, cv2.INPAINT_NS)
    return Image.fromarray(cv2.cvtColor(cleaned, cv2.COLOR_BGR2RGB)), True


def clean_corner_watermark(im: Image.Image) -> Image.Image:
    """Replace bottom-right Gemini sparkle in symmetrical collector card corners using mirrored bottom-left filigree."""
    w, h = im.size
    pw = max(16, int(round(w * 0.175)))
    ph = max(16, int(round(h * 0.095)))
    left_corner = im.crop((0, h - ph, pw, h)).transpose(Image.Transpose.FLIP_LEFT_RIGHT).convert("RGBA")

    # Smooth feather on left & top edge of the mirrored patch
    mask = Image.new("L", (pw, ph), 255)
    mpx = mask.load()
    feather_x = max(4, pw // 6)
    feather_y = max(4, ph // 6)
    for y in range(ph):
        fy = min(1.0, y / feather_y)
        for x in range(pw):
            fx = min(1.0, x / feather_x)
            mpx[x, y] = int(round(255 * fx * fy))

    base = im.convert("RGBA")
    base.paste(left_corner, (w - pw, h - ph), mask)
    return base.convert("RGB")


def normalize_filename(fname: str) -> str:
    stem, _ = os.path.splitext(fname)
    norm = stem.strip().lower().replace(" ", "_").replace("-", "_")
    aliases = {
        "ramesses_i_i": "ramesses_ii",
        "ragnar_lothbrok": "ragnar",
        "pierre": "pierre_terrail",
        "jadwiga": "jadwiga",
        "robin": "robin_hood",
        "arthur": "king_arthur",
        "hannibal": "hannibal_barca",
        "baldwin": "baldwin_iv",
        "qin": "qin_emperor",
        "moctezuma": "moctezuma_i",
        "arnold": "arnold_von_winkelried",
        "elizabeth": "elizabeth_bathory",
        "caesar": "julius_caesar",
        "joan": "joan_of_arc",
        "manco": "manco_capac",
        "belisarius": "flavius_belisarius",
        "cyrus": "cyrus_the_great",
        "sanada": "sanada_yukimura",
        "wu": "empress_wu",
        "frederick": "frederick_i",
    }
    return aliases.get(norm, norm) + ".png"


# Multi-card collector sheet mappings (left -> right card hero slugs)
SHEET_CARDS_MAP = {
    "amanitore-john-pakal": ["amanitore", "john_zizka", "pakal"],
    "charles-leonidas-alexander": ["charles_the_great", "leonidas", "alexander_the_great"],
    "cleopatra-arash-boudicca": ["cleopatra", "arash", "boudicca"],
    "jhon-isaabelaa-gaius": ["john_henry", "isabella_of_castile", "gaius_marius"],
    "mehmedd-yi sun-zenobia": ["mehmed_ii", "yi_sun_shin", "zenobia"],
    "bedivere-constance-neils": ["bedivere", "constance", "niels_ebbesen"],
    "genghis-hammurabi-cao": ["genghis_khan", "hammurabi", "cao_cao"],
    "richard-peter-elcid": ["richard_i", "peter_the_great", "el_cid"],
    "tokugawa-darius-louis": ["tokugawa_ieyasu", "darius_i", "louis_ix"],
    "yiseoung-william-abaoji": ["yi_seong_gye", "william_wallace", "abaoji"],
    "arminius-mulan-robin": ["arminius", "mulan", "robin_hood"],
    "arnold-salatani-toyotomi": ["arnold_von_winkelried", "saladin", "toyotomi_hideyoshi"],
    "hannibal-arthus-atlanta": ["hannibal_barca", "king_arthur", "atalanta"],
    "moctezuma-caenis-jebe": ["moctezuma_i", "caenis", "jebe"],
    "qin-baldwin-matilda": ["qin_emperor", "baldwin_iv", "matilda_of_flanders"],
    "cyrus-seondeok": ["cyrus_the_great", "seondeok"],
    "empresswu-ashoka-spartacus": ["empress_wu", "ashoka", "spartacus"],
    "hippolyta-fredrick-william": ["hippolyta", "frederick_i", "william_i"],
    "pelayo-vlasta-trajan": ["pelayo", "vlasta", "trajan"],
    "sanada-edward-samson": ["sanada_yukimura", "edward", "samson"],
    "jullius-gilgamesh-joan arc": ["julius_caesar", "gilgamesh", "joan_of_arc"],
    "medb-manco-bjorn": ["medb", "manco_capac", "bjorn"],
    "theodara-elizabeth-himmiko": ["theodora", "elizabeth_bathory", "himiko"],
    "tomyris-nebuchadnezzar-flavius": ["tomyris", "nebuchadnezzar_ii", "flavius_belisarius"],
    "tutankhamun-seigfried-khubilai": ["tutankhamun", "siegfried", "khubilai_khan"],
    "appollo-medusa-horus": ["apollo", "medusa", "horus"],
    "athena-anubis-tengu": ["athena", "anubis", "great_tengu"],
    "loki-fufei-ninetails": ["loki", "fu_fei", "nine_tails"],
    "wukong-posidon-ares": ["wukong", "poseidon", "ares"],
}


def split_horizontal_cards(im: Image.Image) -> tuple[list[Image.Image], bool]:
    """Detect and split multi-card sheets separated by bright white OR dark screenshot vertical gaps.

    Returns (cards, is_raw_screenshot).
    """
    rgb = im.convert("RGB")
    px = rgb.load()
    w, h = rgb.size
    y_samples = list(range(int(h * 0.08), int(h * 0.92), 6))
    n_samples = max(1, len(y_samples))

    def collect_segments(is_gap_px, min_seg_ratio: float):
        segs = []
        start = None
        for x in range(w):
            non_gap = sum(1 for y in y_samples if not is_gap_px(px[x, y]))
            active = non_gap > n_samples * 0.25
            if active and start is None:
                start = x
            elif not active and start is not None:
                if x - start >= int(w * min_seg_ratio):
                    segs.append((start, x))
                start = None
        if start is not None and w - start >= int(w * min_seg_ratio):
            segs.append((start, w))
        return segs

    # Mode 1: Gemini bright-white separated collector sheet
    white_segs = collect_segments(lambda c: c[0] > 235 and c[1] > 235 and c[2] > 235, 0.12)
    if len(white_segs) > 1:
        return [trim_uniform_border(im.crop((x0, 0, x1, h))) for x0, x1 in white_segs], False

    # Mode 2: Raw in-game card gallery screenshot (dark background gaps between cards)
    dark_segs = collect_segments(lambda c: (sum(c) / 3.0) < 82, 0.14)
    if len(dark_segs) > 1:
        cards = []
        for x0, x1 in dark_segs:
            sub = trim_uniform_border(im.crop((x0, 0, x1, h)), trim_dark=True)
            # Reject extreme sliver edge artifacts (e.g. a peeked 4th card sliver)
            aspect = sub.width / max(1, sub.height)
            if 0.45 <= aspect <= 0.95:
                cards.append(sub)
        if cards:
            return cards, True

    # Single card: check whether it has dark screenshot outer margins
    trimmed_dark = trim_uniform_border(im, trim_dark=True)
    if trimmed_dark.size != im.size:
        return [trimmed_dark], True
    return [trim_uniform_border(im)], False


def save_face_crop_if_missing(card_im: Image.Image, slug: str):
    """Extract a crisp square face avatar from the upper portrait area if no Fandom face icon exists."""
    imm_dir = os.path.join(PUBLIC_IMAGES, "immortals")
    os.makedirs(imm_dir, exist_ok=True)
    out_face = os.path.join(imm_dir, f"{slug}_icon.png")
    if os.path.exists(out_face):
        return
    w, h = card_im.size
    face_box = (int(w * 0.20), int(h * 0.13), int(w * 0.80), int(h * 0.54))
    face = enhance_image(card_im.crop(face_box), target_size=(256, 256))
    face.save(out_face, "PNG", optimize=True)


def process_portraits():
    out_dir = os.path.join(PUBLIC_IMAGES, "portraits")
    os.makedirs(out_dir, exist_ok=True)
    candidate_dirs = [
        os.path.join(RAW_DIR, "portraits"),
        os.path.join(RAW_DIR, "immortal-portraits"),
    ]
    count = 0
    for root_dir in candidate_dirs:
        if not os.path.isdir(root_dir):
            continue
        for dp, _, files in os.walk(root_dir):
            for fname in sorted(files):
                if not fname.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
                    continue
                stem = os.path.splitext(fname)[0].strip().lower()
                raw_im = Image.open(os.path.join(dp, fname))
                sheet_slugs = SHEET_CARDS_MAP.get(stem)
                if sheet_slugs or raw_im.width > raw_im.height * 1.2:
                    cards, is_raw = split_horizontal_cards(raw_im)
                else:
                    single = trim_uniform_border(raw_im, trim_dark=True)
                    is_raw = single.size != raw_im.size
                    cards = [single]

                if sheet_slugs and len(cards) == len(sheet_slugs):
                    target_names = [f"{s}.png" for s in sheet_slugs]
                elif len(cards) == 1:
                    target_names = [normalize_filename(fname)]
                else:
                    parts = [p.strip().lower().replace(" ", "_") for p in stem.replace("__", "-").split("-") if p.strip()]
                    target_names = [normalize_filename(parts[i]) if i < len(parts) else f"{stem}_{i+1}.png" for i in range(len(cards))]

                for idx, (card, out_name) in enumerate(zip(cards, target_names)):
                    cleaned, had_badge = remove_affection_badge(card) if is_raw else (card, False)
                    is_last_card = idx == len(cards) - 1
                    if is_last_card and not is_raw and not had_badge:
                        cleaned = clean_corner_watermark(cleaned)
                    else:
                        cleaned = cleaned.convert("RGB")

                    max_h = 960
                    min_h = 640
                    if cleaned.height > max_h:
                        ratio = max_h / cleaned.height
                        new_sz = (int(round(cleaned.width * ratio)), max_h)
                        polished = enhance_image(cleaned, target_size=new_sz)
                    elif cleaned.height < min_h:
                        target_h = 850
                        ratio = target_h / cleaned.height
                        new_sz = (int(round(cleaned.width * ratio)), target_h)
                        polished = enhance_image(cleaned, target_size=new_sz)
                    else:
                        polished = enhance_image(cleaned)

                    polished.save(os.path.join(out_dir, out_name), "PNG", optimize=True)
                    slug = os.path.splitext(out_name)[0]
                    save_face_crop_if_missing(polished, slug)
                    count += 1
    if count:
        print(f"[portraits] Processed {count} enhanced card portraits -> {out_dir}")
    return count


CURRENCY_GRID_4X4 = {
    "currencies 1": [
        "days_of_gratitude_coin.png",
        "vision_of_zuma.png",
        "lustrous_pearl.png",
        "tycoon_coin.png",
        "water_dragon_crystal.png",
        "fire_dragon_crystal.png",
        "wind_dragon_crystal.png",
        "earth_dragon_crystal.png",
        "lightning_dragon_crystal.png",
        "purity_crystal.png",
        "plum_revenge.png",
        "raffle_ticket.png",
        "divine_coin.png",
        "merit_coin.png",
        "eternal_grail.png",
        "silver_coin.png",
    ],
    "currencies 2": [
        "magic_wand.png",
        "glorious_challenge_credentials.png",
        "crystal_ball.png",
        "universal_fragment.png",
        "small_sp_recovery.png",
        "medium_sp_recovery.png",
        "major_sp_recovery.png",
        "small_ap_recovery.png",
        "medium_ap_recovery.png",
        "major_ap_recovery.png",
    ],
}


def split_currency_grid(im: Image.Image) -> list[Image.Image]:
    """Split a square 4x4 currency sprite sheet separated by bright white margins."""
    bgr = cv2.cvtColor(np.array(im.convert("RGB")), cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    nonwhite = gray < 240

    def find_segs(active_arr):
        res, s = [], None
        for i, v in enumerate(active_arr):
            if v and s is None:
                s = i
            elif not v and s is not None:
                if i - s > 50:
                    res.append((s, i))
                s = None
        if s is not None and len(active_arr) - s > 50:
            res.append((s, len(active_arr)))
        return res

    cols = find_segs(nonwhite.mean(axis=0) > 0.08)
    rows = find_segs(nonwhite.mean(axis=1) > 0.08)
    tiles: list[Image.Image] = []
    rgb = im.convert("RGB")
    for r0, r1 in rows:
        for c0, c1 in cols:
            tile = rgb.crop((c0, r0, c1, r1))
            tiles.append(trim_uniform_border(tile))
    return tiles


def clean_currency_sparkle(im: Image.Image) -> Image.Image:
    """Inpaint out the bottom-right Gemini sparkle cleanly while preserving purple card corner texture."""
    bgr = cv2.cvtColor(np.array(im.convert("RGB")), cv2.COLOR_RGB2BGR)
    h, w, _ = bgr.shape
    roi_x0, roi_y0 = int(w * 0.72), int(h * 0.72)
    roi_x1, roi_y1 = w - 2, h - 2
    roi = bgr[roi_y0:roi_y1, roi_x0:roi_x1]
    gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
    star_mask = (gray > 98).astype(np.uint8) * 255
    star_mask = cv2.dilate(star_mask, np.ones((7, 7), np.uint8), iterations=1)
    mask = np.zeros((h, w), dtype=np.uint8)
    mask[roi_y0:roi_y1, roi_x0:roi_x1] = star_mask
    cleaned = cv2.inpaint(bgr, mask, 6, cv2.INPAINT_TELEA)
    return Image.fromarray(cv2.cvtColor(cleaned, cv2.COLOR_BGR2RGB))


def process_currencies():
    out_dir = os.path.join(PUBLIC_IMAGES, "icons")
    os.makedirs(out_dir, exist_ok=True)
    count = 0
    seen_dirs = set()
    for sub in ("currencies", "Currency"):
        in_dir = os.path.join(RAW_DIR, sub)
        real_dir = os.path.normcase(os.path.abspath(in_dir))
        if not os.path.isdir(in_dir) or real_dir in seen_dirs:
            continue
        seen_dirs.add(real_dir)
        for fname in sorted(os.listdir(in_dir)):
            if not fname.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
                continue
            stem = os.path.splitext(fname)[0].strip().lower()
            im = Image.open(os.path.join(in_dir, fname))
            grid_names = CURRENCY_GRID_4X4.get(stem)
            if grid_names:
                tiles = split_currency_grid(im)
                has_sparkle_corner = stem == "currencies 1"
                for idx, (tile, out_name) in enumerate(zip(tiles, grid_names)):
                    cleaned = (
                        clean_currency_sparkle(tile)
                        if (has_sparkle_corner and idx == len(tiles) - 1)
                        else tile
                    )
                    polished = enhance_image(cleaned, target_size=(192, 192))
                    polished.save(os.path.join(out_dir, out_name), "PNG", optimize=True)
                    count += 1
            else:
                trimmed = trim_uniform_border(im)
                polished = enhance_image(trimmed, target_size=(192, 192))
                polished.save(os.path.join(out_dir, normalize_filename(fname)), "PNG", optimize=True)
                count += 1
    if count:
        print(f"[currencies] Processed {count} enhanced currency icons -> {out_dir}")
    return count


def process_standalone_folder(sub: str, target_subdir: str, max_dim: int | None = None, square_size: int | None = None):
    in_dir = os.path.join(RAW_DIR, sub)
    out_dir = os.path.join(PUBLIC_IMAGES, target_subdir)
    if not os.path.isdir(in_dir):
        return 0
    os.makedirs(out_dir, exist_ok=True)
    count = 0
    for fname in sorted(os.listdir(in_dir)):
        if not fname.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
            continue
        im = Image.open(os.path.join(in_dir, fname))
        im = trim_uniform_border(im)
        if square_size:
            im = enhance_image(im, target_size=(square_size, square_size))
        else:
            if max_dim and max(im.size) > max_dim:
                ratio = max_dim / max(im.size)
                new_sz = (int(round(im.width * ratio)), int(round(im.height * ratio)))
                im = enhance_image(im, target_size=new_sz)
            else:
                im = enhance_image(im)
        out_name = normalize_filename(fname)
        im.save(os.path.join(out_dir, out_name), "PNG", optimize=True)
        count += 1
    if count:
        print(f"[{sub}] Processed {count} enhanced assets -> {out_dir}")
    return count


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default="all", choices=["all", "tok", "portraits", "artifacts", "currencies"])
    args = parser.parse_args()

    if args.only in ("all", "tok"):
        process_tok()
    if args.only in ("all", "portraits"):
        process_portraits()
    if args.only in ("all", "artifacts"):
        process_standalone_folder("artifacts", "artifacts", square_size=192)
    if args.only in ("all", "currencies"):
        process_currencies()


if __name__ == "__main__":
    main()
