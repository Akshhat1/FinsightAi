"""
FinsightAI — OCR + ML Microservice
Endpoints:
  POST /api/extract   — Tesseract OCR receipt extraction
  POST /api/forecast  — Facebook Prophet cash-flow forecasting
"""

import re
from io import BytesIO

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
from PIL import Image
import pytesseract

# ── Prophet (optional) ──────────────────────────────────────────────────────
try:
    from prophet import Prophet
    import pandas as pd
    PROPHET_AVAILABLE = True
except ImportError:
    try:
        from neuralprophet import NeuralProphet
        import pandas as pd
        PROPHET_AVAILABLE = "neural"
    except ImportError:
        PROPHET_AVAILABLE = False

# Point to the installed Tesseract binary
pytesseract.pytesseract.tesseract_cmd = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

# ── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="FinsightAI OCR + ML Service",
    description="Tesseract OCR, Facebook Prophet Forecasting",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:8080"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Parsing helpers ───────────────────────────────────────────────────────────
DATE_PATTERNS = [
    r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b",
    r"\b(\d{4}[/-]\d{1,2}[/-]\d{1,2})\b",
    r"\b([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{2,4})\b",
    r"\b(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4})\b",
]
AMOUNT_PATTERN = re.compile(r"[₹$€£]?\s*(\d+[,.]?\d*\.?\d{0,2})")


def _extract_merchant(lines):
    parts = []
    for line in lines:
        cleaned = line.strip()
        if not cleaned:
            continue
        if re.match(r"^\d+[/-]", cleaned) or re.match(r"^[\d.,$€£₹ ]+$", cleaned):
            continue
        parts.append(cleaned)
        if len(parts) >= 2:
            break
    return " — ".join(parts) if parts else "Unknown"


def _extract_date(text):
    for pattern in DATE_PATTERNS:
        m = re.search(pattern, text)
        if m:
            return m.group(1)
    return None


def _extract_total(text):
    for line in text.splitlines():
        if re.search(r"\btotal\b", line, re.IGNORECASE):
            amounts = AMOUNT_PATTERN.findall(line)
            if amounts:
                return amounts[-1]
    all_amounts = AMOUNT_PATTERN.findall(text)
    if all_amounts:
        numeric = []
        for a in all_amounts:
            try:
                numeric.append(float(a.replace(",", "")))
            except ValueError:
                continue
        if numeric:
            return f"{max(numeric):.2f}"
    return None


# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.get("/", tags=["Health"])
async def root():
    return {
        "service": "FinsightAI OCR + ML",
        "status": "ok",
        "prophet": str(PROPHET_AVAILABLE),
    }


@app.post("/api/extract", tags=["OCR"])
async def extract_receipt(file: UploadFile = File(...)):
    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(400, f"Invalid file type '{file.content_type}'. Please upload an image.")
    try:
        contents = await file.read()
        image = Image.open(BytesIO(contents))
    except Exception:
        raise HTTPException(400, "Could not open the uploaded file as an image.")
    try:
        raw_text: str = pytesseract.image_to_string(image)
    except Exception as exc:
        raise HTTPException(500, f"OCR processing failed: {exc}")

    lines = raw_text.splitlines()
    return JSONResponse(content={
        "success": True,
        "data": {
            "merchant_name": _extract_merchant(lines),
            "date": _extract_date(raw_text),
            "total": _extract_total(raw_text),
            "raw_text": raw_text,
        },
    })


# ── Prophet Forecast endpoint ─────────────────────────────────────────────────

class ForecastRequest(BaseModel):
    history: List[dict]   # [{ds: "2024-01-01", y: 45000.0}, ...]
    periods: int = 3


@app.post("/api/forecast", tags=["ML"])
async def forecast_cashflow(req: ForecastRequest):
    if len(req.history) < 2:
        return JSONResponse(content={
            "forecast": [],
            "message": "Not enough data. Upload at least 2 months of receipts for forecasting."
        })

    if PROPHET_AVAILABLE is True:
        # Facebook Prophet
        df = pd.DataFrame(req.history)
        df["ds"] = pd.to_datetime(df["ds"])
        df["y"] = df["y"].astype(float)

        model = Prophet(yearly_seasonality=False, weekly_seasonality=False, daily_seasonality=False)
        model.fit(df)
        future = model.make_future_dataframe(periods=req.periods, freq="MS")
        forecast = model.predict(future)

        result = []
        future_rows = forecast.tail(req.periods)
        for _, row in future_rows.iterrows():
            result.append({
                "ds": str(row["ds"])[:10],
                "yhat": round(float(row["yhat"]), 2),
                "yhat_lower": round(float(row["yhat_lower"]), 2),
                "yhat_upper": round(float(row["yhat_upper"]), 2),
            })
        return JSONResponse(content={"forecast": result, "engine": "prophet"})

    elif PROPHET_AVAILABLE == "neural":
        # NeuralProphet fallback
        df = pd.DataFrame(req.history)
        df["ds"] = pd.to_datetime(df["ds"])
        df["y"] = df["y"].astype(float)

        model = NeuralProphet()
        model.fit(df, freq="MS", epochs=50, progress=None)
        future = model.make_future_dataframe(df, periods=req.periods, n_historic_predictions=False)
        forecast = model.predict(future)

        result = []
        for _, row in forecast.iterrows():
            result.append({
                "ds": str(row["ds"])[:10],
                "yhat": round(float(row["yhat1"]), 2),
                "yhat_lower": round(float(row["yhat1"]) * 0.85, 2),
                "yhat_upper": round(float(row["yhat1"]) * 1.15, 2),
            })
        return JSONResponse(content={"forecast": result, "engine": "neuralprophet"})

    else:
        # Simple linear regression fallback (no external deps)
        import statistics
        values = [float(h["y"]) for h in req.history]
        n = len(values)
        xs = list(range(n))
        mean_x = statistics.mean(xs)
        mean_y = statistics.mean(values)
        num = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, values))
        den = sum((x - mean_x) ** 2 for x in xs) or 1
        slope = num / den
        intercept = mean_y - slope * mean_x

        from datetime import datetime, timedelta
        last_date = datetime.strptime(req.history[-1]["ds"], "%Y-%m-%d")
        result = []
        for i in range(1, req.periods + 1):
            pred = intercept + slope * (n + i - 1)
            month = (last_date.replace(day=1) + timedelta(days=32 * i)).replace(day=1)
            result.append({
                "ds": month.strftime("%Y-%m-%d"),
                "yhat": round(max(pred, 0), 2),
                "yhat_lower": round(max(pred * 0.8, 0), 2),
                "yhat_upper": round(max(pred * 1.2, 0), 2),
            })
        return JSONResponse(content={"forecast": result, "engine": "linear_regression_fallback"})
