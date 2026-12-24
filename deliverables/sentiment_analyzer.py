#!/usr/bin/env python3
"""
sentiment_analyzer.py — Stage 4 Sentiment Analysis
Supports two open-source modes:
  1. --model vader   : VADER lexicon scorer (fast, CPU-only, confidence_score=None)
  2. --model roberta : HuggingFace cardiffnlp/twitter-roberta-base-sentiment-latest
                       (emits calibrated softmax probability as confidence_score)

Never fabricates confidence scores when the model does not provide them.
"""

import argparse
import json
from typing import Tuple, Optional

def analyze_vader(text: str) -> Tuple[str, float, Optional[float], str]:
    from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
    analyzer = SentimentIntensityAnalyzer()
    scores = analyzer.polarity_scores(text)
    compound = round(float(scores["compound"]), 2)
    if compound >= 0.05:
        label = "Positive"
    elif compound <= -0.05:
        label = "Negative"
    else:
        label = "Neutral"
    # VADER compound score is NOT a calibrated class probability -> return None
    return label, compound, None, "VADER Lexicon (compound polarity)"

def analyze_roberta(text: str) -> Tuple[str, float, Optional[float], str]:
    from transformers import pipeline
    clf = pipeline(
        "sentiment-analysis",
        model="cardiffnlp/twitter-roberta-base-sentiment-latest",
        top_k=None,
    )
    preds = clf(text[:512])[0]
    by_label = {p["label"].capitalize(): float(p["score"]) for p in preds}
    best_label = max(by_label, key=by_label.get)
    confidence = round(by_label[best_label], 3)
    signed_score = round(by_label.get("Positive", 0.0) - by_label.get("Negative", 0.0), 2)
    return best_label, signed_score, confidence, "RoBERTa-base-sentiment-latest"

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input-json", required=True)
    parser.add_argument("--output-json", required=True)
    parser.add_argument("--model", choices=["vader", "roberta"], default="vader")
    args = parser.parse_args()

    with open(args.input_json, "r", encoding="utf-8") as f:
        records = json.load(f)

    for rec in records:
        text = rec.get("cleaned_text", "")
        if args.model == "roberta":
            label, score, conf, model_name = analyze_roberta(text)
        else:
            label, score, conf, model_name = analyze_vader(text)

        rec["sentiment_label"] = label
        rec["sentiment_score"] = score
        rec["confidence_score"] = conf
        rec["model_name"] = model_name

    with open(args.output_json, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2)

    print(f"Scored {len(records)} reviews using {args.model}.")

if __name__ == "__main__":
    main()
