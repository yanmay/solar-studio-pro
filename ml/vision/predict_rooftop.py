"""Run trained PyTorch RooftopUNet inference on a satellite tile and emit OGC API Features GeoJSON."""
from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np
import torch

from ml.vision.build_rooftop_dataset import tile_to_bbox
from ml.vision.rooftop_unet import CLASS_NAMES, NUM_CLASSES, RooftopUNet

DEFAULT_CKPT = Path(__file__).resolve().parents[1] / "artifacts" / "rooftop_unet.pt"


def load_rooftop_model(ckpt_path: Path = DEFAULT_CKPT, device: str | None = None) -> tuple[RooftopUNet, torch.device]:
    dev = torch.device(device or ("cuda" if torch.cuda.is_available() else "cpu"))
    bundle = torch.load(ckpt_path, map_location=dev, weights_only=False)
    model = RooftopUNet(
        in_channels=3,
        num_classes=int(bundle.get("num_classes", NUM_CLASSES)),
        base=int(bundle.get("base_channels", 32)),
    ).to(dev)
    state = {
        k: v.float() if v.is_floating_point() else v
        for k, v in bundle["state_dict_fp16"].items()
    }
    model.load_state_dict(state)
    model.eval()
    return model, dev


@torch.no_grad()
def segment_rgb_tile(model: RooftopUNet, dev: torch.device, rgb: np.ndarray) -> dict:
    """Predict 4-class mask and return pixel ratios + simplified contours."""
    h, w = rgb.shape[:2]
    resized = cv2.resize(rgb, (256, 256), interpolation=cv2.INTER_LINEAR)
    x = torch.from_numpy((resized.astype(np.float32) / 255.0).transpose(2, 0, 1)).unsqueeze(0).to(dev)
    with torch.amp.autocast(device_type=dev.type, enabled=dev.type == "cuda"):
        mask = model(x).argmax(dim=1).squeeze(0).cpu().numpy().astype(np.uint8)
    if (h, w) != (256, 256):
        mask = cv2.resize(mask, (w, h), interpolation=cv2.INTER_NEAREST)

    total_px = float(mask.size)
    ratios = {CLASS_NAMES[c]: round(float((mask == c).sum() / total_px), 4) for c in range(NUM_CLASSES)}
    return {"mask": mask, "class_ratios": ratios}


def mask_to_ogc_geojson(mask: np.ndarray, tx: int, ty: int, zoom: int = 19) -> dict:
    """Convert predicted roof (1) & obstruction (2) masks into OGC API Features CRS84 GeoJSON."""
    south, west, north, east = tile_to_bbox(tx, ty, zoom)
    h, w = mask.shape[:2]
    features = []

    for cls_id, cls_name in ((1, "RooftopSolarSurface"), (2, "RooftopExclusionZone")):
        binary = (mask == cls_id).astype(np.uint8)
        contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        for idx, cnt in enumerate(contours):
            if cv2.contourArea(cnt) < 30:
                continue
            eps = 0.02 * cv2.arcLength(cnt, True)
            approx = cv2.approxPolyDP(cnt, eps, True)
            ring = []
            for pt in approx[:, 0, :]:
                lng = west + (float(pt[0]) / w) * (east - west)
                lat = north - (float(pt[1]) / h) * (north - south)
                ring.append([round(lng, 7), round(lat, 7)])
            if len(ring) >= 3:
                ring.append(ring[0])
                features.append(
                    {
                        "type": "Feature",
                        "id": f"{cls_name.lower()}-{idx + 1}",
                        "geometry": {"type": "Polygon", "coordinates": [ring]},
                        "properties": {"featureClass": cls_name},
                    }
                )

    return {
        "type": "FeatureCollection",
        "conformsTo": [
            "http://www.opengis.net/spec/ogcapi-features-1/1.0/conf/core",
            "http://www.opengis.net/spec/ogcapi-features-1/1.0/conf/geojson",
        ],
        "numberMatched": len(features),
        "numberReturned": len(features),
        "features": features,
    }
