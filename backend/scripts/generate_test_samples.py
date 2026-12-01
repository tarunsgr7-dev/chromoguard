import os
import sys
import cv2
import numpy as np


def create_cassette_with_ref_card(mode: str) -> np.ndarray:
    """
    Generates a realistic 640x440 drug-cassette + 4-swatch reference-card test image.
    mode: 'positive' | 'negative' | 'invalid_blurry'
    """
    w, h = 640, 440
    # Soft matte lab bench background (BGR)
    img = np.full((h, w, 3), (235, 228, 222), dtype=np.uint8)

    # Subtle ambient lighting gradient
    grad_x = np.linspace(-8, 8, w, dtype=np.float32)
    img = np.clip(img.astype(np.float32) + grad_x[None, :, None], 0, 255).astype(np.uint8)

    # 1. Reference Color Card (left side) with crisp dark frame & 4 calibration swatches
    cv2.rectangle(img, (42, 62), (222, 382), (200, 195, 190), -1)  # drop shadow
    cv2.rectangle(img, (36, 56), (216, 376), (22, 28, 38), -1)     # dark frame
    cv2.rectangle(img, (44, 64), (208, 368), (250, 250, 250), -1)  # white card body

    # 4 calibration swatches: White, Neutral Gray, Cyan, Magenta (BGR)
    cv2.rectangle(img, (52, 74), (122, 206), (250, 250, 250), -1)
    cv2.rectangle(img, (52, 74), (122, 206), (210, 210, 210), 1)
    cv2.rectangle(img, (130, 74), (200, 206), (145, 145, 145), -1)
    cv2.rectangle(img, (52, 216), (122, 348), (210, 140, 20), -1)
    cv2.rectangle(img, (130, 216), (200, 348), (110, 30, 195), -1)
    cv2.putText(img, "REF CARD", (56, 92), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (30, 41, 59), 1, cv2.LINE_AA)

    # 2. Plastic Drug-Test Cassette (right side)
    cx1, cy1, cx2, cy2 = 285, 42, 585, 398
    cv2.rectangle(img, (cx1 + 6, cy1 + 6), (cx2 + 6, cy2 + 6), (195, 188, 182), -1)
    cv2.rectangle(img, (cx1, cy1), (cx2, cy2), (248, 249, 251), -1)
    cv2.rectangle(img, (cx1, cy1), (cx2, cy2), (148, 163, 184), 2)

    # Cassette header
    cv2.putText(img, "4-PANEL SCREEN", (cx1 + 65, cy1 + 24), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (15, 23, 42), 2, cv2.LINE_AA)

    # Viewing membrane window aligned with lab_analysis.py strip_roi (y ~ 66..374)
    wx1, wy1, wx2, wy2 = 345, 68, 545, 372
    cv2.rectangle(img, (wx1, wy1), (wx2, wy2), (240, 240, 244), -1)
    cv2.rectangle(img, (wx1, wy1), (wx2, wy2), (180, 188, 198), 2)

    # 5 zones inside y = 66..374 (each ~61px tall): CONTROL, THC, COC, AMP, OPI
    zone_specs = [
        ("C", 96, True),
        ("THC", 158, mode == "negative"),
        ("COC", 220, True),
        ("AMP", 282, True),
        ("OPI", 344, True),
    ]

    for label, zy, has_line in zone_specs:
        cv2.putText(img, label, (cx1 + 14, zy + 5), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (51, 65, 85), 1, cv2.LINE_AA)
        if has_line:
            # Realistic lateral-flow crimson/magenta band (BGR)
            line_color = (55, 25, 165) if label == "C" else (70, 35, 180)
            cv2.rectangle(img, (wx1 + 14, zy - 5), (wx2 - 14, zy + 5), line_color, -1)

    # Sample well at bottom of cassette
    cv2.ellipse(img, (445, 386), (26, 8), 0, 0, 360, (215, 220, 228), -1)
    cv2.ellipse(img, (445, 386), (26, 8), 0, 0, 360, (130, 140, 155), 1)

    if mode == "invalid_blurry":
        # Heavy Gaussian blur + underexposure to trigger Quality Check failure (INVALID / RECAPTURE)
        img = cv2.GaussianBlur(img, (39, 39), 14.0)
        img = np.clip(img.astype(np.float32) * 0.14, 0, 255).astype(np.uint8)

    return img


def main() -> int:
    desktop_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.expanduser("~"), "Desktop")
    os.makedirs(desktop_dir, exist_ok=True)

    targets = [
        ("sample_POSITIVE.png", "positive"),
        ("sample_NEGATIVE.png", "negative"),
        ("sample_INVALID_BLURRY.png", "invalid_blurry"),
    ]

    for filename, mode in targets:
        out_path = os.path.join(desktop_dir, filename)
        img = create_cassette_with_ref_card(mode)
        ok = cv2.imwrite(out_path, img)
        if not ok:
            raise RuntimeError(f"Failed to write {out_path}")
        print(f"Generated: {out_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
