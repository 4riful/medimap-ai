"""
fallback.py
------------
Provides a naive keyword-based fallback classification when the model cannot confidently
predict a department. This is a last-resort approach to ensure at least some department
is suggested, even if the model's prediction was below a reasonable confidence threshold.
"""
"""

"""

def fallback_classification(text: str) -> str:
    """
    Very simple rule-based checks on lowercase text.

    Parameters
    ----------
    text : str
        Raw symptom description.

    Returns
    -------
    str
        Department name (never None).
    """
    lower_text = text.lower()

    # --- Dermatology ------------------------------------------------------ #
    if any(word in lower_text for word in ("rash", "rashes", "itch", "itching")):
        return "Dermatology"

    # --- Cardiology ------------------------------------------------------- #
    if any(phrase in lower_text for phrase in ("heart", "chest pain", "angina")):
        return "Cardiology"

    # --- Neurology -------------------------------------------------------- #
    if any(word in lower_text for word in ("headache", "headaches", "migraine")):
        return "Neurology"

    # --- Orthopedics ------------------------------------------------------ #
    if any(word in lower_text for word in ("bone", "bones", "fracture", "fractures")):
        return "Orthopedics"

    # --- Pediatrics ------------------------------------------------------- #
    if any(word in lower_text for word in ("child", "kid", "toddler", "infant")):
        return "Pediatrics"

    # --- Pulmonology ------------------------------------------------------ #
    if any(word in lower_text for word in ("lung", "lungs", "breathing", "breathlessness")):
        return "Pulmonology"

    # --------------------------------------------------------------------- #
    # Default catch-all
    return "General Medicine"
