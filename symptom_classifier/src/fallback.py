"""
fallback.py
-----------
Naive keyword rules used as a last resort when the model gives no department and no
candidates (every probability is below LOW_CONFIDENCE_THRESHOLD). They only show where a
rule-based backup would plug in; they are not medically accurate.
"""


def fallback_classification(text: str) -> str:
    """Return a department based on simple keyword matches; General Medicine if none match."""
    lower_text = text.lower()

    if "rash" in lower_text or "itch" in lower_text:
        return "Dermatology"
    if "heart" in lower_text or "chest pain" in lower_text:
        return "Cardiology"
    if "headache" in lower_text or "migraine" in lower_text:
        return "Neurology"
    if "bone" in lower_text or "fracture" in lower_text:
        return "Orthopedics"
    if "lung" in lower_text or "breathing" in lower_text:
        return "Pulmonology"

    return "General Medicine"
