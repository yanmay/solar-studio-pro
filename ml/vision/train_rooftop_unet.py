"""Train the 4-class PyTorch RooftopUNet on CUDA GPU (RTX 3050) with mixed precision."""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from torch.utils.data import DataLoader, Dataset, random_split

from ml.vision.build_rooftop_dataset import build_dataset
from ml.vision.rooftop_unet import CLASS_NAMES, NUM_CLASSES, DiceCrossEntropyLoss, RooftopUNet

PALETTE = np.array(
    [
        [24, 24, 27],     # 0: background (charcoal)
        [229, 69, 43],    # 1: usable_roof (Tessel vermilion)
        [56, 189, 248],   # 2: obstruction (cyan)
        [250, 204, 21],   # 3: shadow (amber)
    ],
    dtype=np.uint8,
)


class RooftopTileDataset(Dataset):
    def __init__(self, root: Path, augment: bool = False) -> None:
        self.img_dir = root / "images"
        self.msk_dir = root / "masks"
        self.stems = sorted(p.stem for p in self.img_dir.glob("*.png"))
        self.augment = augment

    def __len__(self) -> int:
        return len(self.stems)

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, torch.Tensor]:
        stem = self.stems[idx]
        img = np.array(Image.open(self.img_dir / f"{stem}.png").convert("RGB"), dtype=np.float32) / 255.0
        msk = np.array(Image.open(self.msk_dir / f"{stem}.png"), dtype=np.int64)

        if self.augment:
            if np.random.rand() > 0.5:
                img = np.ascontiguousarray(img[:, ::-1, :])
                msk = np.ascontiguousarray(msk[:, ::-1])
            if np.random.rand() > 0.5:
                img = np.ascontiguousarray(img[::-1, :, :])
                msk = np.ascontiguousarray(msk[::-1, :])
            # Mild photometric jitter
            scale = float(np.random.uniform(0.9, 1.1))
            img = np.clip(img * scale, 0.0, 1.0)

        x = torch.from_numpy(img.transpose(2, 0, 1))
        y = torch.from_numpy(msk)
        return x, y


@torch.no_grad()
def evaluate(model: torch.nn.Module, loader: DataLoader, device: torch.device) -> dict:
    model.eval()
    inter = np.zeros(NUM_CLASSES, dtype=np.float64)
    union = np.zeros(NUM_CLASSES, dtype=np.float64)
    dice_num = np.zeros(NUM_CLASSES, dtype=np.float64)
    dice_den = np.zeros(NUM_CLASSES, dtype=np.float64)

    for x, y in loader:
        x = x.to(device, non_blocking=True)
        y = y.to(device, non_blocking=True)
        with torch.amp.autocast(device_type=device.type, enabled=device.type == "cuda"):
            preds = model(x).argmax(dim=1)
        p_np = preds.cpu().numpy()
        y_np = y.cpu().numpy()
        for c in range(NUM_CLASSES):
            p_c = p_np == c
            y_c = y_np == c
            i_c = np.logical_and(p_c, y_c).sum()
            u_c = np.logical_or(p_c, y_c).sum()
            inter[c] += i_c
            union[c] += u_c
            dice_num[c] += 2.0 * i_c
            dice_den[c] += p_c.sum() + y_c.sum()

    per_class_iou = {
        CLASS_NAMES[c]: round(float(inter[c] / max(union[c], 1.0)), 4)
        for c in range(NUM_CLASSES)
    }
    per_class_dice = {
        CLASS_NAMES[c]: round(float(dice_num[c] / max(dice_den[c], 1.0)), 4)
        for c in range(NUM_CLASSES)
    }
    miou = round(float(np.mean(list(per_class_iou.values()))), 4)
    mdice = round(float(np.mean(list(per_class_dice.values()))), 4)
    return {
        "mIoU": miou,
        "mDice": mdice,
        "per_class_iou": per_class_iou,
        "per_class_dice": per_class_dice,
    }


@torch.no_grad()
def save_visual_grid(model: torch.nn.Module, val_ds: Dataset, device: torch.device, out_path: Path) -> None:
    model.eval()
    rows = []
    count = min(4, len(val_ds))
    for i in range(count):
        x, y = val_ds[i]
        with torch.amp.autocast(device_type=device.type, enabled=device.type == "cuda"):
            pred = model(x.unsqueeze(0).to(device)).argmax(dim=1).squeeze(0).cpu().numpy()
        rgb = (x.numpy().transpose(1, 2, 0) * 255.0).clip(0, 255).astype(np.uint8)
        gt_col = PALETTE[y.numpy()]
        pr_col = PALETTE[pred]
        overlay = (0.55 * rgb + 0.45 * pr_col).astype(np.uint8)
        row = np.concatenate([rgb, gt_col, pr_col, overlay], axis=1)
        rows.append(row)
    if rows:
        grid = np.concatenate(rows, axis=0)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(grid).save(out_path)


def train(epochs: int = 40, batch_size: int = 8, lr: float = 1.5e-3, target_samples: int = 220) -> dict:
    vision_dir = Path(__file__).resolve().parent
    dataset_dir = vision_dir / "dataset"
    artifacts_dir = vision_dir.parent / "artifacts"
    artifacts_dir.mkdir(parents=True, exist_ok=True)

    if not (dataset_dir / "dataset_meta.json").exists():
        print("Building satellite + OSM rooftop dataset...")
        build_dataset(dataset_dir, target_samples=target_samples)

    dataset_meta = json.loads((dataset_dir / "dataset_meta.json").read_text(encoding="utf-8"))
    full_ds = RooftopTileDataset(dataset_dir, augment=False)
    n_total = len(full_ds)
    n_val = max(12, int(round(n_total * 0.2)))
    n_train = n_total - n_val

    gen = torch.Generator().manual_seed(42)
    train_subset, val_subset = random_split(full_ds, [n_train, n_val], generator=gen)

    # Enable augmentation only on training split
    train_ds = RooftopTileDataset(dataset_dir, augment=True)
    train_ds.stems = [full_ds.stems[i] for i in train_subset.indices]
    val_ds = RooftopTileDataset(dataset_dir, augment=False)
    val_ds.stems = [full_ds.stems[i] for i in val_subset.indices]

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Training RooftopUNet on {device} ({torch.cuda.get_device_name(0) if device.type == 'cuda' else 'CPU'}) | train={n_train}, val={n_val}, epochs={epochs}")

    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True, num_workers=0, pin_memory=(device.type == "cuda"))
    val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False, num_workers=0, pin_memory=(device.type == "cuda"))

    model = RooftopUNet(in_channels=3, num_classes=NUM_CLASSES, base=32).to(device)
    # Upweight minority rooftop classes (obstruction & shadow)
    class_weights = torch.tensor([0.6, 1.4, 2.8, 2.2], device=device)
    criterion = DiceCrossEntropyLoss(class_weights=class_weights)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs, eta_min=1e-5)
    scaler = torch.amp.GradScaler(device=device.type, enabled=device.type == "cuda")

    best_miou = -1.0
    best_metrics: dict = {}
    t0 = time.time()
    ckpt_path = artifacts_dir / "rooftop_unet.pt"

    for epoch in range(1, epochs + 1):
        model.train()
        running_loss = 0.0
        for x, y in train_loader:
            x = x.to(device, non_blocking=True)
            y = y.to(device, non_blocking=True)
            optimizer.zero_grad(set_to_none=True)
            with torch.amp.autocast(device_type=device.type, enabled=device.type == "cuda"):
                logits = model(x)
                loss = criterion(logits, y)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
            running_loss += float(loss.item()) * x.size(0)

        scheduler.step()
        train_loss = running_loss / max(n_train, 1)

        if epoch == 1 or epoch % 5 == 0 or epoch == epochs:
            val_metrics = evaluate(model, val_loader, device)
            print(
                f"Epoch {epoch:02d}/{epochs} | loss={train_loss:.4f} | "
                f"val_mIoU={val_metrics['mIoU']:.4f} | val_mDice={val_metrics['mDice']:.4f} | "
                f"roof_IoU={val_metrics['per_class_iou']['usable_roof']:.4f} | "
                f"obs_IoU={val_metrics['per_class_iou']['obstruction']:.4f} | "
                f"shd_IoU={val_metrics['per_class_iou']['shadow']:.4f}"
            )
            if val_metrics["mIoU"] > best_miou:
                best_miou = val_metrics["mIoU"]
                best_metrics = val_metrics
                # Store FP16 state dict for compact deployable artifact
                fp16_state = {k: v.detach().cpu().half() if v.is_floating_point() else v.detach().cpu() for k, v in model.state_dict().items()}
                torch.save(
                    {
                        "architecture": "RooftopUNet",
                        "base_channels": 32,
                        "num_classes": NUM_CLASSES,
                        "class_names": CLASS_NAMES,
                        "state_dict_fp16": fp16_state,
                        "val_metrics": val_metrics,
                    },
                    ckpt_path,
                )

    elapsed = round(time.time() - t0, 2)
    # Reload best weights and export visual verification grid
    best_bundle = torch.load(ckpt_path, map_location=device, weights_only=False)
    model.load_state_dict({k: v.float() if v.is_floating_point() else v for k, v in best_bundle["state_dict_fp16"].items()})
    vis_path = Path(r"C:\Users\noobg\.gemini\antigravity\brain\3948d5e2-71e7-4380-9fd6-2dd8425aae14\scratch\vision-audit\val_predictions.png")
    save_visual_grid(model, val_ds, device, vis_path)

    summary = {
        "device": torch.cuda.get_device_name(0) if device.type == "cuda" else "cpu",
        "epochs": epochs,
        "train_samples": n_train,
        "val_samples": n_val,
        "dataset": dataset_meta,
        "elapsed_seconds": elapsed,
        "best_val_metrics": best_metrics,
        "checkpoint": str(ckpt_path),
        "visual_grid": str(vis_path),
    }
    (artifacts_dir / "rooftop_unet_metrics.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--lr", type=float, default=1.5e-3)
    parser.add_argument("--samples", type=int, default=220)
    args = parser.parse_args()
    train(epochs=args.epochs, batch_size=args.batch_size, lr=args.lr, target_samples=args.samples)
