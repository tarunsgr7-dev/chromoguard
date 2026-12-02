# ChromaGuard — Presumptive Colorimetric Narcotics Screening & Forensic Integrity System

**Team Code Storm | Next Gen Build-a-thon — Vidyavardhaka College of Engineering (VVCE), Mysuru**

ChromaGuard is a full-stack computer-vision and cryptographic integrity platform designed to eliminate subjective human interpretation and evidence tampering in presumptive colorimetric narcotics field screening.

---

## Key Features

1. **Automated Image Quality Gate (OpenCV Laplacian & Luminance Check)**
   - Rejects blurry, out-of-focus, or poorly lit captures (`INVALID / RECAPTURE`) before recording evidence using Variance of Laplacian sharpness and brightness thresholds.
2. **Reference Color Card Detection & Lighting Calibration**
   - Detects calibration reference swatches alongside test cassettes to normalize ambient lighting shifts (`ΔL*`, `Δa*`, `Δb*`), with automatic **Cassette White-Point & Control-Line Fallback** when external cards are absent.
3. **CIELAB (`L*a*b*`) Color Space & `ΔE` Classification**
   - Converts calibrated strip ROIs from BGR to perceptual CIELAB color space (`cv2.cvtColor`) and computes Euclidean `ΔE` color distance across drug panels (**THC, COC, AMP, OPI**) to output standardized presumptive calls:
     - `POSITIVE`
     - `NEGATIVE`
     - `INCONCLUSIVE`
     - `INVALID / RECAPTURE`
4. **Server-Sealed Cryptographic Integrity (HMAC-SHA256) & Tamper Detection**
   - Generates a private server-sealed cryptographic digest for every examination record and detects any post-capture data or pixel modification (`TAMPERING DETECTED`).
5. **Forensic PDF Report & Verification QR Code**
   - Exports a timestamped, GPS-tagged forensic summary sheet with OpenCV ROI annotations, CIELAB metrics, and a verification QR code.

---

## Tech Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend API:** Node.js, Express.js, JWT Authentication, HMAC-SHA256 Integrity Engine
- **Computer Vision:** Python 3, OpenCV (`opencv-python-headless`), NumPy
- **Database / Storage:** Supabase (with automatic local disk + in-memory fallback)

---

## Quick Start (Local Setup)

### 1. Start the Backend (`http://localhost:5000`)
```bash
cd backend
npm install
pip install opencv-python-headless numpy
npm start
```

### 2. Start the Frontend (`http://localhost:5173`)
```bash
npm install
npm run dev
```

### Demo Credentials
- **Username:** `tester1`
- **Password:** `chromoguard123`

> **Disclaimer:** ChromaGuard is a presumptive screening research prototype for decision support and chain-of-custody integrity. All presumptive findings require confirmatory laboratory analysis (e.g., GC-MS / LC-MS).
