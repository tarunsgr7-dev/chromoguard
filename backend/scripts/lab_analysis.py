import argparse
import json
import math
import sys
import cv2
import numpy as np


def channel_stats(arr: np.ndarray) -> dict:
    return {
        "mean": round(float(np.mean(arr)), 2),
        "std": round(float(np.std(arr)), 2),
        "min": round(float(np.min(arr)), 2),
        "max": round(float(np.max(arr)), 2),
    }


def bgr_to_standard_lab(bgr_img: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    lab_img = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2LAB)
    l_raw, a_raw, b_raw = cv2.split(lab_img)
    l_star = l_raw.astype(np.float32) * (100.0 / 255.0)
    a_star = a_raw.astype(np.float32) - 128.0
    b_star = b_raw.astype(np.float32) - 128.0
    return l_star, a_star, b_star


def compute_dominant_color(bgr_img: np.ndarray) -> dict:
    h, w = bgr_img.shape[:2]
    max_dim = 128
    if max(h, w) > max_dim:
        scale = max_dim / float(max(h, w))
        resized = cv2.resize(
            bgr_img,
            (max(1, int(w * scale)), max(1, int(h * scale))),
            interpolation=cv2.INTER_AREA,
        )
    else:
        resized = bgr_img

    pixels = resized.reshape(-1, 3)
    quantized = (pixels // 16) * 16 + 8
    unique_colors, counts = np.unique(quantized, axis=0, return_counts=True)
    dominant_idx = int(np.argmax(counts))
    dominant_bgr = unique_colors[dominant_idx].astype(np.uint8)
    dominance_ratio = round(float(counts[dominant_idx]) / float(len(pixels)), 4)

    dominant_patch = dominant_bgr.reshape(1, 1, 3)
    dominant_lab = cv2.cvtColor(dominant_patch, cv2.COLOR_BGR2LAB)[0, 0]

    b, g, r = int(dominant_bgr[0]), int(dominant_bgr[1]), int(dominant_bgr[2])
    return {
        "hex": f"#{r:02x}{g:02x}{b:02x}",
        "rgb": [r, g, b],
        "lab": {
            "L": round(float(dominant_lab[0]) * (100.0 / 255.0), 2),
            "a": round(float(dominant_lab[1]) - 128.0, 2),
            "b": round(float(dominant_lab[2]) - 128.0, 2),
        },
        "dominanceRatio": dominance_ratio,
    }


def check_image_quality(bgr_img: np.ndarray) -> dict:
    gray = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2GRAY)
    laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(np.mean(gray))

    is_blurry = laplacian_var < 20.0
    is_too_dark = brightness < 35.0
    is_overexposed = brightness > 250.0
    passed = not (is_blurry or is_too_dark or is_overexposed)

    reasons = []
    if is_blurry:
        reasons.append(f"Low sharpness (Laplacian variance {laplacian_var:.1f} < 20.0)")
    if is_too_dark:
        reasons.append(f"Underexposed image (brightness {brightness:.1f} < 35.0)")
    if is_overexposed:
        reasons.append(f"Overexposed image (brightness {brightness:.1f} > 250.0)")

    return {
        "laplacianVariance": round(laplacian_var, 2),
        "brightness": round(brightness, 2),
        "passed": passed,
        "reason": "; ".join(reasons) if reasons else "Sharpness and exposure within acceptable range.",
    }


def detect_reference_card(bgr_img: np.ndarray) -> tuple[tuple[int, int, int, int] | None, list[dict]]:
    h, w = bgr_img.shape[:2]
    img_area = float(h * w)

    gray = cv2.cvtColor(bgr_img, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blurred, 30, 110)
    kernel = np.ones((3, 3), np.uint8)
    dilated = cv2.dilate(edges, kernel, iterations=1)

    contours, _ = cv2.findContours(dilated, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    best_box = None
    best_score = -1.0

    for cnt in contours:
        area = cv2.contourArea(cnt)
        if area < img_area * 0.015 or area > img_area * 0.45:
            continue

        peri = cv2.arcLength(cnt, True)
        approx = cv2.approxPolyDP(cnt, 0.03 * peri, True)
        if len(approx) != 4:
            continue

        x, y, cw, ch = cv2.boundingRect(approx)
        if cw < 24 or ch < 24:
            continue

        aspect = cw / float(ch)
        if aspect < 0.35 or aspect > 2.5:
            continue

        roi = bgr_img[y : y + ch, x : x + cw]
        mid_x, mid_y = max(1, cw // 2), max(1, ch // 2)
        quads = [
            roi[0:mid_y, 0:mid_x],
            roi[0:mid_y, mid_x:cw],
            roi[mid_y:ch, 0:mid_x],
            roi[mid_y:ch, mid_x:cw],
        ]
        if any(q.size == 0 for q in quads):
            continue

        # A reference color card has distinct swatch colors across quadrants (white/gray/color),
        # whereas a white test cassette has nearly uniform white quadrants.
        q_means = np.array([np.mean(q.reshape(-1, 3), axis=0) for q in quads])
        quadrant_diversity = float(np.mean(np.std(q_means, axis=0)))
        if quadrant_diversity > 22.0 and quadrant_diversity > best_score:
            best_score = quadrant_diversity
            best_box = (int(x), int(y), int(cw), int(ch))

    swatches = []
    if best_box is not None:
        x, y, cw, ch = best_box
        roi = bgr_img[y : y + ch, x : x + cw]
        mid_x, mid_y = max(1, cw // 2), max(1, ch // 2)
        quadrants = [
            ("Top-Left Swatch", roi[0:mid_y, 0:mid_x]),
            ("Top-Right Swatch", roi[0:mid_y, mid_x:cw]),
            ("Bottom-Left Swatch", roi[mid_y:ch, 0:mid_x]),
            ("Bottom-Right Swatch", roi[mid_y:ch, mid_x:cw]),
        ]
        for label, patch in quadrants:
            if patch.size == 0:
                continue
            l_s, a_s, b_s = bgr_to_standard_lab(patch)
            swatches.append(
                {
                    "label": label,
                    "L": round(float(np.mean(l_s)), 2),
                    "a": round(float(np.mean(a_s)), 2),
                    "b": round(float(np.mean(b_s)), 2),
                }
            )

    return best_box, swatches


def calibrate_lab_channels(
    bgr_img: np.ndarray,
    card_box: tuple[int, int, int, int] | None,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, dict]:
    l_star, a_star, b_star = bgr_to_standard_lab(bgr_img)
    h, w = bgr_img.shape[:2]

    if card_box is not None:
        x, y, cw, ch = card_box
        ref_l = l_star[y : y + ch, x : x + cw].reshape(-1)
        ref_a = a_star[y : y + ch, x : x + cw].reshape(-1)
        ref_b = b_star[y : y + ch, x : x + cw].reshape(-1)
        mode = "Reference Card Calibrated"
        percentile = 75
    else:
        y1, y2 = int(h * 0.15), max(int(h * 0.85), int(h * 0.15) + 1)
        x1, x2 = int(w * 0.20), max(int(w * 0.80), int(w * 0.20) + 1)
        ref_l = l_star[y1:y2, x1:x2].reshape(-1)
        ref_a = a_star[y1:y2, x1:x2].reshape(-1)
        ref_b = b_star[y1:y2, x1:x2].reshape(-1)
        mode = "Cassette White-Point Fallback"
        percentile = 80

    thresh = np.percentile(ref_l, percentile)
    bright_mask = ref_l >= thresh
    if not np.any(bright_mask):
        bright_mask = np.ones_like(ref_l, dtype=bool)

    white_l = float(np.mean(ref_l[bright_mask]))
    white_a = float(np.mean(ref_a[bright_mask]))
    white_b = float(np.mean(ref_b[bright_mask]))

    # Ideal D65 white housing / card white point: L*=96.0, a*=0.0, b*=0.0
    bias_l = float(np.clip(white_l - 96.0, -30.0, 30.0))
    bias_a = float(np.clip(white_a - 0.0, -25.0, 25.0))
    bias_b = float(np.clip(white_b - 0.0, -25.0, 25.0))

    l_cal = np.clip(l_star - bias_l, 0.0, 100.0)
    a_cal = np.clip(a_star - bias_a, -128.0, 127.0)
    b_cal = np.clip(b_star - bias_b, -128.0, 127.0)

    calibration_info = {
        "mode": mode,
        "cardDetected": card_box is not None,
        "cardBoundingBox": list(card_box) if card_box is not None else None,
        "lightingBias": {
            "deltaL": round(bias_l, 2),
            "deltaA": round(bias_a, 2),
            "deltaB": round(bias_b, 2),
        },
    }
    return l_cal, a_cal, b_cal, calibration_info


def determine_strip_roi(w: int, h: int, card_box: tuple[int, int, int, int] | None) -> tuple[int, int, int, int]:
    if card_box is not None:
        cx, _, cw, _ = card_box
        card_center_x = cx + cw / 2.0
        if card_center_x < w * 0.5:
            sx1 = max(int(w * 0.50), cx + cw + 8)
            sx2 = int(w * 0.90)
        else:
            sx1 = int(w * 0.10)
            sx2 = min(int(w * 0.50), max(sx1 + 20, cx - 8))
        if sx2 - sx1 < 20:
            sx1, sx2 = int(w * 0.25), int(w * 0.75)
    else:
        sx1, sx2 = int(w * 0.28), int(w * 0.72)

    sy1, sy2 = int(h * 0.15), int(h * 0.85)
    return sx1, sy1, max(20, sx2 - sx1), max(40, sy2 - sy1)


def delta_e_76(l1: float, a1: float, b1: float, l2: float, a2: float, b2: float) -> float:
    return math.sqrt((l1 - l2) ** 2 + (a1 - a2) ** 2 + (b1 - b2) ** 2)


def classify_panel_from_delta_e(delta_e: float, quality_passed: bool) -> str:
    if not quality_passed:
        return "INVALID / RECAPTURE"
    if delta_e >= 12.0:
        return "NEGATIVE"
    if delta_e >= 6.0:
        return "INCONCLUSIVE"
    return "POSITIVE"


def extract_strip_panels(
    l_cal: np.ndarray,
    a_cal: np.ndarray,
    b_cal: np.ndarray,
    strip_roi: tuple[int, int, int, int],
    quality_passed: bool,
) -> tuple[dict, list[dict], str]:
    sx, sy, sw, sh = strip_roi
    strip_l = l_cal[sy : sy + sh, sx : sx + sw]
    strip_a = a_cal[sy : sy + sh, sx : sx + sw]
    strip_b = b_cal[sy : sy + sh, sx : sx + sw]

    # Calibrated membrane background = brightest 20% in strip ROI
    bg_thresh = np.percentile(strip_l, 80)
    bg_mask = strip_l >= bg_thresh
    if not np.any(bg_mask):
        bg_mask = np.ones_like(strip_l, dtype=bool)
    bg_l = float(np.mean(strip_l[bg_mask]))
    bg_a = float(np.mean(strip_a[bg_mask]))
    bg_b = float(np.mean(strip_b[bg_mask]))

    zone_names = ["CONTROL", "THC", "COC", "AMP", "OPI"]
    zone_h = max(1, sh // len(zone_names))

    control_info = {"deltaE": 0.0, "detected": False}
    panels = []

    for idx, name in enumerate(zone_names):
        zy1 = sy + idx * zone_h
        zy2 = sy + sh if idx == len(zone_names) - 1 else sy + (idx + 1) * zone_h
        zl = l_cal[zy1:zy2, sx : sx + sw]
        za = a_cal[zy1:zy2, sx : sx + sw]
        zb = b_cal[zy1:zy2, sx : sx + sw]

        # Sample the darkest 30% of pixels in the zone to capture any test/control line
        line_thresh = np.percentile(zl, 30)
        line_mask = zl <= line_thresh
        if not np.any(line_mask):
            line_mask = np.ones_like(zl, dtype=bool)

        mean_l = float(np.mean(zl[line_mask]))
        mean_a = float(np.mean(za[line_mask]))
        mean_b = float(np.mean(zb[line_mask]))
        de = round(delta_e_76(mean_l, mean_a, mean_b, bg_l, bg_a, bg_b), 2)

        if name == "CONTROL":
            control_info = {
                "deltaE": de,
                "detected": de >= 8.0,
                "L": round(mean_l, 2),
                "a": round(mean_a, 2),
                "b": round(mean_b, 2),
            }
        else:
            status = classify_panel_from_delta_e(de, quality_passed)
            panels.append(
                {
                    "panel": name,
                    "L": round(mean_l, 2),
                    "a": round(mean_a, 2),
                    "b": round(mean_b, 2),
                    "deltaE": de,
                    "status": status,
                    "roi": [sx, zy1, sw, zy2 - zy1],
                }
            )

    if not quality_passed:
        overall = "INVALID / RECAPTURE"
    elif any(p["status"] == "POSITIVE" for p in panels):
        overall = "POSITIVE"
    elif any(p["status"] == "INCONCLUSIVE" for p in panels):
        overall = "INCONCLUSIVE"
    else:
        overall = "NEGATIVE"

    return control_info, panels, overall


def render_annotated_image(
    bgr_img: np.ndarray,
    card_box: tuple[int, int, int, int] | None,
    strip_roi: tuple[int, int, int, int],
    panels: list[dict],
    calibration_mode: str,
    classification: str,
    out_path: str,
) -> None:
    annotated = bgr_img.copy()
    h, w = annotated.shape[:2]

    # Ensure image is large enough for legible annotations
    if w < 320:
        scale = 320.0 / float(w)
        annotated = cv2.resize(annotated, (320, max(1, int(h * scale))), interpolation=cv2.INTER_LINEAR)
    else:
        scale = 1.0

    def sx(val: int) -> int:
        return int(round(val * scale))

    if card_box is not None:
        cx, cy, cw, ch = card_box
        cv2.rectangle(annotated, (sx(cx), sx(cy)), (sx(cx + cw), sx(cy + ch)), (16, 185, 129), 2)
        cv2.putText(
            annotated,
            "REF CARD",
            (sx(cx), max(16, sx(cy) - 6)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.45,
            (16, 185, 129),
            1,
            cv2.LINE_AA,
        )

    rx, ry, rw, rh = strip_roi
    cv2.rectangle(annotated, (sx(rx), sx(ry)), (sx(rx + rw), sx(ry + rh)), (217, 70, 239), 2)
    cv2.putText(
        annotated,
        "STRIP ROI",
        (sx(rx), max(16, sx(ry) - 6)),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.45,
        (217, 70, 239),
        1,
        cv2.LINE_AA,
    )

    for p in panels:
        px, py, pw, ph = p["roi"]
        color = (
            (34, 197, 94)
            if p["status"] == "POSITIVE"
            else (234, 179, 8)
            if p["status"] == "INCONCLUSIVE"
            else (59, 130, 246)
            if p["status"] == "NEGATIVE"
            else (239, 68, 68)
        )
        # Convert RGB tuple to BGR for OpenCV
        bgr_color = (color[2], color[1], color[0])
        cv2.rectangle(annotated, (sx(px), sx(py)), (sx(px + pw), sx(py + ph)), bgr_color, 1)
        cv2.putText(
            annotated,
            f"{p['panel']} dE={p['deltaE']}",
            (sx(px) + 4, sx(py) + max(12, sx(ph) // 2)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.35,
            bgr_color,
            1,
            cv2.LINE_AA,
        )

    cv2.rectangle(annotated, (0, 0), (annotated.shape[1], 24), (11, 29, 58), -1)
    cv2.putText(
        annotated,
        f"{classification} | {calibration_mode}",
        (8, 16),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.42,
        (255, 255, 255),
        1,
        cv2.LINE_AA,
    )

    cv2.imwrite(out_path, annotated)


def analyze_image(image_path: str, annotated_out: str | None = None) -> dict:
    img = cv2.imread(image_path, cv2.IMREAD_COLOR)
    if img is None or img.size == 0:
        raise ValueError(f"Unable to decode image at path: {image_path}")

    height, width = img.shape[:2]

    # Stage 1: Quality Check
    quality = check_image_quality(img)

    # Stage 2: Reference Color Card Detection & Lighting Calibration
    card_box, swatches = detect_reference_card(img)
    l_cal, a_cal, b_cal, calibration = calibrate_lab_channels(img, card_box)
    calibration["swatches"] = swatches

    # Stage 3: Calibrated CIELAB Channel Metrics
    mean_bgr = np.mean(img.reshape(-1, 3), axis=0)
    mean_r, mean_g, mean_b = int(round(mean_bgr[2])), int(round(mean_bgr[1])), int(round(mean_bgr[0]))

    # Stage 4: Strip ROI & Delta-E Classification
    strip_roi = determine_strip_roi(width, height, card_box)
    control_line, panels, classification = extract_strip_panels(
        l_cal, a_cal, b_cal, strip_roi, quality["passed"]
    )

    if annotated_out:
        render_annotated_image(
            img,
            card_box,
            strip_roi,
            panels,
            calibration["mode"],
            classification,
            annotated_out,
        )

    return {
        "colorSpace": "CIELAB",
        "imageDimensions": {
            "width": int(width),
            "height": int(height),
        },
        "quality": quality,
        "calibration": calibration,
        "classification": classification,
        "controlLine": control_line,
        "panels": [
            {
                "panel": p["panel"],
                "L": p["L"],
                "a": p["a"],
                "b": p["b"],
                "deltaE": p["deltaE"],
                "status": p["status"],
            }
            for p in panels
        ],
        "channels": {
            "L": channel_stats(l_cal),
            "a": channel_stats(a_cal),
            "b": channel_stats(b_cal),
        },
        "meanColor": {
            "hex": f"#{mean_r:02x}{mean_g:02x}{mean_b:02x}",
            "rgb": [mean_r, mean_g, mean_b],
        },
        "dominantColor": compute_dominant_color(img),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="ChromaGuard OpenCV CIELAB Analysis")
    parser.add_argument("image_path", help="Path to uploaded image")
    parser.add_argument("--annotated-out", default=None, help="Output path for annotated PNG")
    args = parser.parse_args()

    try:
        result = analyze_image(args.image_path, args.annotated_out)
        sys.stdout.write(json.dumps(result) + "\n")
        return 0
    except Exception as exc:
        sys.stderr.write(json.dumps({"error": str(exc)}) + "\n")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
