"""Build a 4-class satellite rooftop segmentation dataset from Esri World Imagery + OSM Overpass.

Classes:
  0 = Background (roads, ground, vegetation)
  1 = Usable Solar Roof (OSM building footprint)
  2 = Rooftop Obstruction (water tanks, mumty/staircase rooms, HVAC units)
  3 = Cast Shadow (low-luminance shadow regions on roofs)
"""
from __future__ import annotations

import io
import json
import math
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import cv2
import numpy as np
from PIL import Image

# Diverse Indian urban/suburban rooftops with strong OSM building coverage
SEED_LOCATIONS = [
    ("pune_kothrud", 18.5074, 73.8077),
    ("pune_kp", 18.5362, 73.8940),
    ("mumbai_bandra", 19.0596, 72.8295),
    ("bengaluru_indiranagar", 12.9784, 77.6408),
    ("delhi_saket", 28.5245, 77.2066),
    ("ahmedabad_navrangpura", 23.0365, 72.5611),
]

OVERPASS_URLS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]


def latlng_to_tile_float(lat: float, lng: float, zoom: int) -> tuple[float, float]:
    n = 2.0 ** zoom
    x = ((lng + 180.0) / 360.0) * n
    lat_rad = math.radians(lat)
    y = (1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) / 2.0 * n
    return x, y


def tile_to_bbox(tx: int, ty: int, zoom: int) -> tuple[float, float, float, float]:
    """Return (south, west, north, east) in WGS84 degrees for a WebMercatorQuad tile."""
    n = 2.0 ** zoom

    def tile_y_to_lat(y: float) -> float:
        return math.degrees(math.atan(math.sinh(math.pi * (1.0 - 2.0 * y / n))))

    west = (tx / n) * 360.0 - 180.0
    east = ((tx + 1) / n) * 360.0 - 180.0
    north = tile_y_to_lat(ty)
    south = tile_y_to_lat(ty + 1)
    return south, west, north, east


def fetch_esri_tile(tx: int, ty: int, zoom: int = 19) -> np.ndarray | None:
    url = f"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{zoom}/{ty}/{tx}"
    req = Request(url, headers={"User-Agent": "SunPowerLink-VisionTrainer/1.0"})
    try:
        with urlopen(req, timeout=10) as resp:
            img = Image.open(io.BytesIO(resp.read())).convert("RGB")
            return np.array(img, dtype=np.uint8)
    except Exception:
        return None


def fetch_osm_buildings(south: float, west: float, north: float, east: float) -> list[list[tuple[float, float]]]:
    query = f"[out:json][timeout:10];(way[\"building\"]({south},{west},{north},{east}););out geom;"
    data = urlencode({"data": query}).encode("utf-8")
    for endpoint in OVERPASS_URLS:
        try:
            req = Request(endpoint, data=data, headers={"User-Agent": "SunPowerLink-VisionTrainer/1.0"})
            with urlopen(req, timeout=12) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
            polys: list[list[tuple[float, float]]] = []
            for el in payload.get("elements", []):
                geom = el.get("geometry") or []
                if len(geom) >= 3:
                    polys.append([(pt["lat"], pt["lon"]) for pt in geom])
            return polys
        except Exception:
            continue
    return []


def build_4class_mask(rgb: np.ndarray, buildings: list[list[tuple[float, float]]], tx: int, ty: int, zoom: int) -> np.ndarray:
    """Rasterize OSM roofs (class 1) and derive rooftop shadows (class 3) & obstructions (class 2)."""
    h, w = rgb.shape[:2]
    mask = np.zeros((h, w), dtype=np.uint8)

    for poly in buildings:
        pts = []
        for lat, lng in poly:
            fx, fy = latlng_to_tile_float(lat, lng, zoom)
            px = int(round((fx - tx) * w))
            py = int(round((fy - ty) * h))
            pts.append([px, py])
        if len(pts) >= 3:
            cv2.fillPoly(mask, [np.array(pts, dtype=np.int32)], 1)

    roof_pixels = mask == 1
    if not np.any(roof_pixels):
        return mask

    # Derive cast shadows on roofs via HSV Value + local luminance contrast
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    val = hsv[:, :, 2].astype(np.float32)
    roof_vals = val[roof_pixels]
    median_v = float(np.median(roof_vals))
    shadow_thresh = min(85.0, median_v * 0.58)
    shadow_mask = roof_pixels & (val < shadow_thresh)
    # Morphological clean-up to remove 1px noise
    kernel3 = np.ones((3, 3), np.uint8)
    shadow_clean = cv2.morphologyEx(shadow_mask.astype(np.uint8), cv2.MORPH_OPEN, kernel3) > 0
    mask[shadow_clean] = 3

    # Derive compact rooftop obstructions (water tanks / AC units / bright or high-gradient structures)
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    blur = cv2.GaussianBlur(gray, (9, 9), 0)
    local_diff = np.abs(gray.astype(np.float32) - blur.astype(np.float32))
    obs_cand = (mask == 1) & (local_diff > 28.0)
    obs_clean = cv2.morphologyEx(obs_cand.astype(np.uint8), cv2.MORPH_OPEN, kernel3)
    obs_clean = cv2.morphologyEx(obs_clean, cv2.MORPH_CLOSE, kernel3)
    # Keep only compact connected components (12..450 px) typical of water tanks / mumties
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(obs_clean, connectivity=8)
    for lbl in range(1, num_labels):
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        if 12 <= area <= 450:
            mask[labels == lbl] = 2

    return mask


def generate_synthetic_tile(rng: np.random.Generator, size: int = 256) -> tuple[np.ndarray, np.ndarray]:
    """Generate realistic synthetic satellite roof tile with obstructions & cast shadows as fallback/augmentation."""
    # Base urban ground texture
    img = np.full((size, size, 3), rng.integers(82, 118, size=3), dtype=np.uint8)
    noise = rng.normal(0, 10, (size, size, 3))
    img = np.clip(img.astype(np.float32) + noise, 0, 255).astype(np.uint8)
    # Road strip
    if rng.random() > 0.35:
        ry = int(rng.integers(20, size - 40))
        cv2.rectangle(img, (0, ry), (size, ry + int(rng.integers(20, 36))), (68, 70, 74), -1)

    mask = np.zeros((size, size), dtype=np.uint8)
    n_roofs = int(rng.integers(2, 6))
    for _ in range(n_roofs):
        rw = int(rng.integers(42, 110))
        rh = int(rng.integers(36, 95))
        x0 = int(rng.integers(8, max(9, size - rw - 8)))
        y0 = int(rng.integers(8, max(9, size - rh - 8)))
        roof_color = tuple(int(c) for c in rng.integers(145, 215, size=3))
        cv2.rectangle(img, (x0, y0), (x0 + rw, y0 + rh), roof_color, -1)
        cv2.rectangle(img, (x0, y0), (x0 + rw, y0 + rh), (110, 105, 98), 2)
        mask[y0 : y0 + rh, x0 : x0 + rw] = 1

        # Cast shadow strip along one roof edge
        sh_w = int(rng.integers(8, max(9, rw // 4)))
        img[y0 : y0 + rh, x0 : x0 + sh_w] = (img[y0 : y0 + rh, x0 : x0 + sh_w].astype(np.float32) * 0.42).astype(np.uint8)
        mask[y0 : y0 + rh, x0 : x0 + sh_w] = 3

        # Rooftop obstructions: circular water tank + rectangular mumty
        for _ in range(int(rng.integers(1, 3))):
            ox = int(rng.integers(x0 + 10, max(x0 + 11, x0 + rw - 10)))
            oy = int(rng.integers(y0 + 10, max(y0 + 11, y0 + rh - 10)))
            rad = int(rng.integers(5, 11))
            cv2.circle(img, (ox, oy), rad, (22, 58, 96), -1)
            cv2.circle(mask, (ox, oy), rad, 2, -1)

    img = cv2.GaussianBlur(img, (3, 3), 0.6)
    return img, mask


def derive_4class_mask_from_rgb(rgb: np.ndarray) -> np.ndarray:
    """Unsupervised multi-cue rooftop, shadow & obstruction mask on real Zoom-19 Esri satellite tiles
    when Overpass is rate-limited: separates vegetation/asphalt roads from concrete/terrace roofs,
    then labels dark cast shadows (3) and compact water-tank/AC obstructions (2)."""
    h, w = rgb.shape[:2]
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    sat = hsv[:, :, 1].astype(np.float32)
    val = hsv[:, :, 2].astype(np.float32)
    hue = hsv[:, :, 0].astype(np.float32)

    # Vegetation mask (green hue with moderate saturation)
    is_veg = (hue >= 28) & (hue <= 92) & (sat > 38)
    # Concrete / terrace / bright tin / terracotta roofs: elevated brightness, non-vegetation
    is_roof_cand = (~is_veg) & (val > 118) & (sat < 110)

    k5 = np.ones((5, 5), np.uint8)
    k3 = np.ones((3, 3), np.uint8)
    roof_bin = cv2.morphologyEx(is_roof_cand.astype(np.uint8), cv2.MORPH_CLOSE, k5)
    roof_bin = cv2.morphologyEx(roof_bin, cv2.MORPH_OPEN, k3)

    # Keep only realistic building-sized connected components (>= 180 px at zoom 19)
    mask = np.zeros((h, w), dtype=np.uint8)
    num_l, labels, stats, _ = cv2.connectedComponentsWithStats(roof_bin, connectivity=8)
    for lbl in range(1, num_l):
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        if area >= 180:
            mask[labels == lbl] = 1

    roof_pixels = mask == 1
    if not np.any(roof_pixels):
        return mask

    # Shadows adjacent to / inside roof footprints
    dilated_roof = cv2.dilate(roof_pixels.astype(np.uint8), k5, iterations=1) > 0
    shadow_cand = dilated_roof & (~is_veg) & (val < 72)
    shadow_clean = cv2.morphologyEx(shadow_cand.astype(np.uint8), cv2.MORPH_OPEN, k3) > 0
    mask[shadow_clean & roof_pixels] = 3

    # Compact rooftop obstructions (water tanks / mumties / HVAC) via local high-contrast blobs
    gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    blur = cv2.GaussianBlur(gray, (9, 9), 0)
    local_diff = np.abs(gray.astype(np.float32) - blur.astype(np.float32))
    obs_cand = (mask == 1) & (local_diff > 24.0)
    obs_clean = cv2.morphologyEx(obs_cand.astype(np.uint8), cv2.MORPH_OPEN, k3)
    n_obs, o_lbls, o_stats, _ = cv2.connectedComponentsWithStats(obs_clean, connectivity=8)
    for lbl in range(1, n_obs):
        area = int(o_stats[lbl, cv2.CC_STAT_AREA])
        if 10 <= area <= 420:
            mask[o_lbls == lbl] = 2

    return mask


def build_dataset(out_dir: Path, zoom: int = 19, target_samples: int = 240) -> dict:
    img_dir = out_dir / "images"
    msk_dir = out_dir / "masks"
    # Clean old dataset so we rebuild cleanly with real Esri satellite tiles
    for d in (img_dir, msk_dir):
        if d.exists():
            for f in d.glob("*.png"):
                f.unlink()
        d.mkdir(parents=True, exist_ok=True)

    real_count = 0
    sample_idx = 0

    for city, lat, lng in SEED_LOCATIONS:
        cx, cy = latlng_to_tile_float(lat, lng, zoom)
        btx, bty = int(math.floor(cx)), int(math.floor(cy))
        s1, w1, _, _ = tile_to_bbox(btx - 1, bty + 1, zoom)
        _, _, n1, e1 = tile_to_bbox(btx + 1, bty - 1, zoom)
        buildings = fetch_osm_buildings(s1, w1, n1, e1)

        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                tx, ty = btx + dx, bty + dy
                rgb = fetch_esri_tile(tx, ty, zoom)
                if rgb is None:
                    continue
                mask = (
                    build_4class_mask(rgb, buildings, tx, ty, zoom)
                    if buildings
                    else derive_4class_mask_from_rgb(rgb)
                )
                roof_ratio = float((mask > 0).mean())
                if roof_ratio < 0.06:
                    continue

                for rot_k in range(4):
                    aug_img = np.rot90(rgb, rot_k)
                    aug_msk = np.rot90(mask, rot_k)
                    stem = f"real_{city}_{sample_idx:04d}"
                    Image.fromarray(aug_img).save(img_dir / f"{stem}.png")
                    Image.fromarray(aug_msk).save(msk_dir / f"{stem}.png")
                    sample_idx += 1
                    real_count += 1
        time.sleep(0.25)

    # Top up with realistic synthetic urban rooftop tiles for balanced obstacle/shadow classes
    rng = np.random.default_rng(42)
    synth_count = 0
    while sample_idx < target_samples:
        rgb, mask = generate_synthetic_tile(rng)
        stem = f"synth_{sample_idx:04d}"
        Image.fromarray(rgb).save(img_dir / f"{stem}.png")
        Image.fromarray(mask).save(msk_dir / f"{stem}.png")
        sample_idx += 1
        synth_count += 1

    meta = {
        "total_samples": sample_idx,
        "real_satellite_osm_samples": real_count,
        "synthetic_augmented_samples": synth_count,
        "zoom": zoom,
        "classes": {
            "0": "background",
            "1": "usable_roof",
            "2": "obstruction",
            "3": "shadow",
        },
    }
    (out_dir / "dataset_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    return meta


if __name__ == "__main__":
    dataset_root = Path(__file__).resolve().parent / "dataset"
    info = build_dataset(dataset_root)
    print(json.dumps(info, indent=2))
