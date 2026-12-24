#!/usr/bin/env python3
"""
nlp_pipeline.py — Stage 3 NLP Processing & Topic Categorization
CarePulse Healthcare NLP & Patient Sentiment Analytics System

Implements:
- Regex tokenization & text normalization
- Healthcare-tuned stopword removal
- Optional WordNet lemmatization (with safe fallback)
- Unigram, Bigram, and Trigram extraction
- Multi-label healthcare topic categorization (9 operational domains)
"""

import argparse
import json
import re
from collections import Counter
from typing import Dict, List

try:
    import nltk
    from nltk.corpus import stopwords
    from nltk.stem import WordNetLemmatizer
    NLTK_AVAILABLE = True
except ImportError:
    NLTK_AVAILABLE = False

DEFAULT_STOPWORDS = {
    "the","and","for","that","this","with","was","were","are","but","not",
    "have","had","has","from","they","them","their","our","you","your","about",
    "into","over","after","before","when","where","which","while","what","been",
    "being","will","would","could","should","very","just","also","even","more",
    "most","some","such","than","then","there","here","only","all","any","both",
    "each","patient","hospital","clinic","department","room","floor","visit"
}

TOPIC_LEXICON: Dict[str, List[str]] = {
    "Doctor Behaviour": ["doctor","dr","physician","surgeon","bedside","listened","dismissed","rushed","empathy","communication"],
    "Nursing Services": ["nurse","nurses","nursing","shift","call button","compassionate","understaffed","overworked","triage"],
    "Waiting Time": ["wait","waited","waiting","delay","delayed","hold","behind schedule","hours"],
    "Hospital Cleanliness": ["clean","cleanliness","spotless","sanitized","dirty","stained","trash","housekeeping","hygiene","restroom"],
    "Billing and Costs": ["bill","billing","charge","charges","cost","insurance","invoice","fee","fees","copay","out-of-network","receipt"],
    "Appointment Management": ["appointment","scheduling","schedule","rescheduling","book","cancelled","slot","portal","check-in"],
    "Staff Responsiveness": ["responsive","unresponsive","reception","front desk","curt","polite","voicemail","updates","coordinated"],
    "Treatment Experience": ["treatment","recovery","surgery","therapy","medication","pain management","discharge instructions"],
    "Infrastructure": ["infrastructure","parking","garage","elevator","seating","signage","mri","wifi","air conditioning","crowded"],
}

def load_stopwords() -> set:
    if NLTK_AVAILABLE:
        try:
            return set(stopwords.words("english")).union(DEFAULT_STOPWORDS)
        except LookupError:
            pass
    return DEFAULT_STOPWORDS

def lemmatize(token: str, lemmatizer) -> str:
    if lemmatizer is None:
        return token
    return lemmatizer.lemmatize(token)

def process_review(text: str, sw: set, lemmatizer) -> dict:
    cleaned = re.sub(r"<[^>]*>", " ", text or "")
    normalized = re.sub(r"[^a-z0-9\s-]", " ", cleaned.lower())
    normalized = re.sub(r"\s+", " ", normalized).strip()

    raw_tokens = [t.strip("-") for t in normalized.split() if len(t) >= 3 and not t.isdigit()]
    tokens = [lemmatize(t, lemmatizer) for t in raw_tokens if t not in sw]

    bigrams = [" ".join(tokens[i:i+2]) for i in range(max(0, len(tokens) - 1))]
    trigrams = [" ".join(tokens[i:i+3]) for i in range(max(0, len(tokens) - 2))]

    topics = []
    for topic, cues in TOPIC_LEXICON.items():
        if any(cue in normalized if " " in cue else re.search(rf"\b{re.escape(cue)}\b", normalized) for cue in cues):
            topics.append(topic)
    if not topics:
        topics = ["Treatment Experience"]

    return {
        "normalized_text": normalized,
        "tokens": tokens,
        "bigrams": bigrams,
        "trigrams": trigrams,
        "topics": topics,
    }

def main():
    parser = argparse.ArgumentParser(description="Run CarePulse NLP preprocessing.")
    parser.add_argument("--input-json", required=True)
    parser.add_argument("--output-json", required=True)
    args = parser.parse_args()

    sw = load_stopwords()
    lemmatizer = WordNetLemmatizer() if NLTK_AVAILABLE else None

    with open(args.input_json, "r", encoding="utf-8") as f:
        records = json.load(f)

    bigram_counter = Counter()
    for rec in records:
        nlp_out = process_review(rec.get("cleaned_text", ""), sw, lemmatizer)
        rec.update(nlp_out)
        bigram_counter.update(nlp_out["bigrams"])

    with open(args.output_json, "w", encoding="utf-8") as f:
        json.dump(records, f, indent=2)

    print(f"Processed {len(records)} reviews. Top 5 bigrams: {bigram_counter.most_common(5)}")

if __name__ == "__main__":
    main()
