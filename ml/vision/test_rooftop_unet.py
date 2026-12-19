"""Unit tests for the trained PyTorch RooftopUNet segmentation model & OGC GeoJSON extractor."""
import unittest
from pathlib import Path

import numpy as np

from ml.vision.predict_rooftop import DEFAULT_CKPT, load_rooftop_model, mask_to_ogc_geojson, segment_rgb_tile


class RooftopVisionTests(unittest.TestCase):
    def test_checkpoint_loads_and_segments_tile(self):
        self.assertTrue(DEFAULT_CKPT.exists(), f"Missing trained checkpoint at {DEFAULT_CKPT}")
        model, device = load_rooftop_model(DEFAULT_CKPT)
        rng = np.random.default_rng(7)
        tile = rng.integers(40, 210, size=(256, 256, 3), dtype=np.uint8)
        result = segment_rgb_tile(model, device, tile)
        self.assertEqual(result["mask"].shape, (256, 256))
        self.assertAlmostEqual(sum(result["class_ratios"].values()), 1.0, places=2)

    def test_mask_to_ogc_geojson_emits_valid_crs84_features(self):
        mask = np.zeros((256, 256), dtype=np.uint8)
        mask[40:160, 50:180] = 1  # usable roof
        mask[70:95, 80:105] = 2   # water tank obstruction
        fc = mask_to_ogc_geojson(mask, tx=369500, ty=234500, zoom=19)
        self.assertEqual(fc["type"], "FeatureCollection")
        self.assertEqual(fc["numberReturned"], 2)
        classes = {f["properties"]["featureClass"] for f in fc["features"]}
        self.assertEqual(classes, {"RooftopSolarSurface", "RooftopExclusionZone"})


if __name__ == "__main__":
    unittest.main()
