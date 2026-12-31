import re
from datetime import date
from typing import Any, Dict, List, Optional, Tuple

# Keyword matchers for auto-classifying grocery item food groups
FOOD_GROUP_KEYWORDS: Dict[str, List[str]] = {
    "Vegetable": [
        "broccoli", "cauliflower", "cabbage", "spinach", "kale", "lettuce",
        "tomato", "potato", "onion", "garlic", "ginger", "carrot", "pepper",
        "capsicum", "cucumber", "zucchini", "squash", "pumpkin", "eggplant",
        "brinjal", "okra", "bhindi", "peas", "beans", "corn", "mushroom",
        "radish", "beet", "celery", "leek", "shallot", "chili", "chilli",
        "coriander", "cilantro", "mint", "asparagus", "artichoke", "veggie",
    ],
    "Fruit": [
        "apple", "banana", "orange", "mandarin", "tangerine", "lemon", "lime",
        "strawberry", "blueberry", "raspberry", "blackberry", "berry", "grape",
        "mango", "papaya", "guava", "pineapple", "watermelon", "melon",
        "cantaloupe", "pomegranate", "fig", "peach", "plum", "pear", "kiwi",
        "avocado", "cherry", "coconut", "dates", "lychee", "fruit",
    ],
    "Meat & Seafood": [
        "chicken", "beef", "steak", "pork", "bacon", "ham", "sausage", "salami",
        "turkey", "lamb", "mutton", "goat", "fish", "salmon", "tuna", "trout",
        "cod", "tilapia", "shrimp", "prawn", "crab", "lobster", "seafood",
        "meat", "drumstick", "wing", "fillet", "egg", "eggs",
    ],
    "Bakery & Pantry": [
        "milk", "cheese", "butter", "yogurt", "curd", "paneer", "cream",
        "bread", "sourdough", "baguette", "croissant", "bagel", "bun", "loaf",
        "rice", "flour", "atta", "pasta", "noodle", "oil", "olive oil", "sugar",
        "salt", "spice", "coffee", "latte", "tea", "juice", "soda", "water",
        "biscuit", "cookie", "chips", "cereal", "oats", "honey", "sauce",
    ],
}

EXPENSE_CATEGORY_KEYWORDS: Dict[str, List[str]] = {
    "food": [
        "coffee", "starbucks", "cafe", "restaurant", "bistro", "pizza", "burger",
        "sushi", "dining", "lunch", "dinner", "breakfast", "bakery", "doordash",
        "ubereats", "zomato", "swiggy", "grocery", "whole foods", "trader joe",
        "market", "supermarket", "walmart", "aldi", "costco", "fresh", "mart",
        "dmart", "bigbasket", "blinkit", "zepto", "instamart", "reliance fresh",
        "kitchen", "bar", "grill", "foods", "produce", "organic", "butcher",
    ],
    "transport": [
        "uber", "lyft", "ola", "rapido", "taxi", "cab", "fuel", "gas", "shell",
        "chevron", "exxon", "petrol", "diesel", "parking", "toll", "metro",
        "subway", "train", "flight", "airline", "indigo", "delta", "bus",
    ],
    "shopping": [
        "amazon", "flipkart", "myntra", "target", "best buy", "apple", "nike",
        "zara", "ikea", "mall", "store", "apparel", "clothing", "shoes",
    ],
    "utilities": [
        "electric", "electricity", "power", "water", "internet", "wifi",
        "broadband", "jio", "airtel", "verizon", "at&t", "comcast", "mobile",
        "phone", "recharge", "utility", "bill",
    ],
    "health": [
        "pharmacy", "cvs", "walgreens", "apollo", "hospital", "clinic", "doctor",
        "dental", "gym", "fitness", "medicine", "health", "medical", "lab",
    ],
    "entertainment": [
        "netflix", "spotify", "disney", "youtube", "cinema", "movie", "pvr",
        "amc", "concert", "ticket", "steam", "game", "prime video",
    ],
    "software": [
        "github", "openai", "aws", "vercel", "adobe", "figma", "notion",
        "slack", "zoom", "software", "hosting", "domain", "icloud",
    ],
}

IGNORE_LINE_PATTERNS = [
    r"\bsub[\s-]*total\b",
    r"\bgrand\s*total\b",
    r"\btotal\b",
    r"\bbalance\b",
    r"\bamount\s*(due|paid)\b",
    r"\bnet\s*amount\b",
    r"\btax\b",
    r"\bgst\b",
    r"\bcgst\b",
    r"\bsgst\b",
    r"\bvat\b",
    r"\bservice\s*charge\b",
    r"\bdiscount\b",
    r"\bsavings?\b",
    r"\bcash\s*(tendered|received)?\b",
    r"\bchange\b",
    r"\btip\b",
    r"\bround\s*off\b",
    r"\bpayment\b",
    r"\bpaid\b",
    r"\bvisa\b",
    r"\bmastercard\b",
    r"\bdebit\b",
    r"\bcredit\b",
    r"\bupi\b",
    r"\butr\b",
    r"\bref\s*(no|id|#)\b",
    r"\btransaction\s*id\b",
    r"\border\s*(no|id|#)\b",
    r"\binvoice\s*(no|id|#)\b",
    r"\breceipt\b",
    r"\bphone\b",
    r"\btel\b",
    r"\bdate\b",
    r"\btime\b",
    r"\bthank\s*you\b",
]


def detect_food_group(text: str) -> str:
    lower = text.lower()
    for group, keywords in FOOD_GROUP_KEYWORDS.items():
        if any(kw in lower for kw in keywords):
            return group
    return "Grocery"


def guess_category(text: str) -> str:
    lower = text.lower()
    best_cat = "other_expense"
    best_score = 0
    for cat_id, keywords in EXPENSE_CATEGORY_KEYWORDS.items():
        score = sum(3 if " " in kw else 2 for kw in keywords if kw in lower)
        if score > best_score:
            best_score = score
            best_cat = cat_id
    # If text contains known food items, strongly prefer Food & Dining
    if best_score == 0 and detect_food_group(lower) != "Grocery":
        return "food"
    return best_cat


def guess_payment_method(text: str) -> str:
    lower = text.lower()
    if any(k in lower for k in ["upi", "gpay", "google pay", "phonepe", "paytm", "bhim", "utr", "paid to"]):
        return "UPI"
    if any(k in lower for k in ["apple pay", "paypal", "wallet"]):
        return "Digital Wallet"
    if any(k in lower for k in ["bank transfer", "neft", "imps", "rtgs", "ach", "wire"]):
        return "Bank Transfer"
    if "cash" in lower and "cashier" not in lower:
        return "Cash"
    return "Card"


def extract_date(text: str) -> str:
    # YYYY-MM-DD / YYYY/MM/DD
    m = re.search(r"\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b", text)
    if m:
        y, mo, d = m.group(1), int(m.group(2)), int(m.group(3))
        if 1 <= mo <= 12 and 1 <= d <= 31:
            return f"{y}-{mo:02d}-{d:02d}"

    # DD/MM/YYYY or MM/DD/YYYY
    m = re.search(r"\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})\b", text)
    if m:
        a, b, y = int(m.group(1)), int(m.group(2)), m.group(3)
        if len(y) == 2:
            y = f"20{y}"
        mo, d = a, b
        if a > 12 and b <= 12:
            d, mo = a, b
        if 1 <= mo <= 12 and 1 <= d <= 31:
            return f"{y}-{mo:02d}-{d:02d}"

    # Named month: 19 Dec 2026 or Dec 19, 2026
    months = {
        "jan": 1, "feb": 2, "mar": 3, "apr": 4, "may": 5, "jun": 6,
        "jul": 7, "aug": 8, "sep": 9, "oct": 10, "nov": 11, "dec": 12,
    }
    m = re.search(r"\b(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*,?\s+(20\d{2})\b", text, re.I)
    if m:
        d, mo_name, y = int(m.group(1)), m.group(2)[:3].lower(), m.group(3)
        return f"{y}-{months[mo_name]:02d}-{d:02d}"

    m = re.search(r"\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),?\s+(20\d{2})\b", text, re.I)
    if m:
        mo_name, d, y = m.group(1)[:3].lower(), int(m.group(2)), m.group(3)
        return f"{y}-{months[mo_name]:02d}-{d:02d}"

    return date.today().isoformat()


def _parse_money(raw: str) -> Optional[float]:
    cleaned = raw.replace(",", "").replace(" ", "").strip()
    try:
        val = float(cleaned)
        if 0 < val < 500_000:
            return val
    except ValueError:
        return None
    return None


def detect_document_type(text: str) -> str:
    lower = text.lower()
    payment_markers = [
        "upi transaction id", "paid to", "payment successful", "transaction successful",
        "debited from", "sent to", "utr", "google pay", "phonepe", "paytm",
        "completed", "bank transfer", "payment receipt", "ref no",
    ]
    if any(k in lower for k in payment_markers):
        return "payment_screenshot"
    grocery_markers = [
        "grocery", "whole foods", "supermarket", "produce", "mart", "fresh",
        "organic", "qty", "kg", "lb", "avocado", "broccoli", "tomato", "apple",
        "milk", "bread", "chicken", "salmon", "beef",
    ]
    if any(k in lower for k in grocery_markers):
        return "grocery_bill"
    return "receipt"


def extract_merchant(lines: List[str], doc_type: str) -> str:
    # Special handling for payment screenshots ("Paid to XYZ", "Sent to XYZ")
    for line in lines:
        m = re.search(r"(?:paid to|sent to|to|merchant|recipient)[:\s]+([A-Za-z0-9 &'.,-]{3,42})", line, re.I)
        if m:
            candidate = m.group(1).strip(" -.,:")
            if len(candidate) >= 3:
                return candidate

    skip_words = [
        "receipt", "invoice", "tax", "tel", "phone", "www", "http", "thank",
        "order", "date", "time", "cashier", "server", "welcome", "payment",
        "successful", "completed", "transaction", "upi", "google pay", "phonepe",
    ]
    for raw in lines[:7]:
        clean = re.sub(r"[^A-Za-z0-9 &'.,-]", "", raw).strip()
        if len(clean) < 3 or len(clean) > 44:
            continue
        if re.match(r"^[\d\s-]+$", clean):
            continue
        if any(w in clean.lower() for w in skip_words):
            continue
        return " ".join(w.capitalize() if len(w) > 2 and w.isupper() else w for w in clean.split())

    return "Payment Screenshot" if doc_type == "payment_screenshot" else "Scanned Receipt"


def extract_total(lines: List[str]) -> Optional[float]:
    money_re = re.compile(r"(?:[$€£₹¥]|rs\.?|inr|usd|eur|gbp)?\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})|\d+\.\d{2}|\d{1,6})\b", re.I)
    dec_re = re.compile(r"(?:[$€£₹¥]|rs\.?|inr)?\s*(\d{1,3}(?:,\d{3})*\.\d{2}|\d+\.\d{2})", re.I)
    sym_re = re.compile(r"(?:[$€£₹¥]|rs\.?|inr|usd|eur|gbp)\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)", re.I)

    # Pass 1: explicit total / amount paid lines
    best_priority: Optional[float] = None
    for line in lines:
        lower = line.lower()
        if any(
            kw in lower
            for kw in ["grand total", "total due", "amount due", "amount paid", "balance due", "you paid", "paid", "sent", "debited"]
        ) or re.search(r"\btotal\b", lower):
            if any(x in lower for x in ["subtotal", "sub-total", "sub total", "savings", "tax", "gst", "upi id", "ref", "utr", "transaction id"]):
                continue
            matches = dec_re.findall(line)
            if not matches:
                matches = sym_re.findall(line)
            if not matches and re.search(r"[$€£₹¥]|rs\.?|inr|amount|paid|total", lower):
                matches = [m for m in money_re.findall(line) if not re.match(r"^20\d{2}$", m)]
            if matches:
                val = _parse_money(matches[-1])
                if val is not None and not (2015 <= val <= 2035 and "." not in matches[-1]):
                    best_priority = max(best_priority or 0, val)

    if best_priority is not None:
        return best_priority

    # Pass 2: largest decimal currency amount (skip huge reference numbers)
    max_val = 0.0
    for line in lines:
        lower = line.lower()
        if any(x in lower for x in ["upi id", "utr", "ref", "transaction id", "order id", "phone", "mobile", "a/c", "account"]):
            continue
        for raw in dec_re.findall(line):
            val = _parse_money(raw)
            if val is not None and 0 < val < 100_000 and val > max_val:
                max_val = val

    if max_val > 0:
        return max_val

    # Pass 3: currency symbol + integer (allows whitespace e.g. "₹ 250", "Rs. 1,250")
    for line in lines:
        lower = line.lower()
        if any(x in lower for x in ["upi id", "utr", "ref", "transaction id", "phone", "mobile"]):
            continue
        for raw in sym_re.findall(line):
            val = _parse_money(raw)
            if val is not None and 0 < val < 200_000 and val > max_val:
                if not (2015 <= val <= 2035 and "." not in raw):
                    max_val = val

    if max_val > 0:
        return max_val

    # Pass 4: payment screenshot fallback — standalone amount on its own line
    # (GPay / PhonePe / Paytm often lose the ₹ vector glyph during OCR)
    standalone_re = re.compile(r"^[^a-zA-Z0-9]{0,2}\s*(\d{1,3}(?:,\d{3})+|\d{1,6})(?:\.(\d{1,2}))?\s*$")
    for line in lines:
        stripped = line.strip()
        # Skip timestamps like 10:45 or dates
        if ":" in stripped or "/" in stripped or "-" in stripped:
            continue
        m = standalone_re.match(stripped)
        if not m:
            continue
        num_str = m.group(1) + (f".{m.group(2)}" if m.group(2) else "")
        raw_digits = m.group(1).replace(",", "")
        # Skip 4-digit years, OTP/last-4 masked digits, and long ref/phone IDs
        if len(raw_digits) >= 7:
            continue
        val = _parse_money(num_str)
        if val is None or val <= 0:
            continue
        if 2015 <= val <= 2035 and not m.group(2):
            continue
        max_val = max(max_val, val)

    return max_val if max_val > 0 else None


def extract_line_items(lines: List[str], purchase_date: str) -> List[Dict[str, Any]]:
    items: List[Dict[str, Any]] = []
    # Matches: "Organic Avocados (4)   $7.99" or "2 x Broccoli  4.98" or "Tomatoes 1kg  ₹60.00"
    item_re = re.compile(
        r"^(?:(\d+(?:\.\d+)?)\s*[xX\*]\s*)?(.+?)\s+[$€£₹]?\s*(\d{1,3}(?:,\d{3})*\.\d{2}|\d+\.\d{2})\s*$"
    )
    ignore_compiled = [re.compile(p, re.I) for p in IGNORE_LINE_PATTERNS]

    for raw in lines:
        line = raw.strip()
        if len(line) < 5 or re.match(r"^[-=*_.]{3,}$", line):
            continue
        if any(rx.search(line) for rx in ignore_compiled):
            continue
        m = item_re.match(line)
        if not m:
            continue
        qty_str, name_raw, price_str = m.group(1), m.group(2), m.group(3)
        price = _parse_money(price_str)
        if price is None or price <= 0 or price > 10_000:
            continue

        # Clean item name & detect inline qty like "(4)" or "2x"
        name = re.sub(r"^[\d\s#.:-]+", "", name_raw).strip(" -*•")
        name = re.sub(r"\s{2,}", " ", name)
        if len(name) < 2 or len(name) > 56 or re.match(r"^\d+$", name):
            continue
        if re.match(r"^(rs\.?|inr|usd|eur|gbp|amount|paid|sent|total)$", name, re.I):
            continue

        qty = 1.0
        if qty_str:
            try:
                qty = max(1.0, float(qty_str))
            except ValueError:
                qty = 1.0
        else:
            paren_qty = re.search(r"\((\d{1,2})\)$", name)
            if paren_qty:
                qty = max(1.0, float(paren_qty.group(1)))

        items.append(
            {
                "itemName": name,
                "price": round(price, 2),
                "quantity": qty,
                "purchaseDate": purchase_date,
                "foodGroup": detect_food_group(name),
            }
        )

    return items


def parse_document(raw_text: str, currency_rate: float = 1.0) -> Dict[str, Any]:
    lines = [l.strip() for l in raw_text.splitlines() if len(l.strip()) > 1]
    doc_type = detect_document_type(raw_text)
    merchant = extract_merchant(lines, doc_type)
    purchase_date = extract_date(raw_text)
    payment_method = guess_payment_method(raw_text)
    total_local = extract_total(lines)
    items_local = extract_line_items(lines, purchase_date)

    # For payment screenshots with no itemized lines, synthesize a single clean item row!
    if not items_local and total_local is not None:
        fallback_label = (
            f"Payment to {merchant}" if doc_type == "payment_screenshot" else merchant
        )
        items_local.append(
            {
                "itemName": fallback_label,
                "price": round(total_local, 2),
                "quantity": 1.0,
                "purchaseDate": purchase_date,
                "foodGroup": detect_food_group(raw_text),
            }
        )

    # If total wasn't explicitly detected, sum extracted line items
    if total_local is None and items_local:
        total_local = round(sum(i["price"] for i in items_local), 2)

    rate = currency_rate if currency_rate and currency_rate > 0 else 1.0
    total_usd = round((total_local or 0.0) / rate, 4)

    items_usd = [
        {
            **item,
            "priceUSD": round(item["price"] / rate, 4),
        }
        for item in items_local
    ]

    category_id = guess_category(f"{merchant}\n{raw_text}")
    if doc_type == "grocery_bill":
        category_id = "food"

    confidence = 92
    if total_local is None:
        confidence -= 30
    if merchant in ("Scanned Receipt", "Payment Screenshot"):
        confidence -= 15
    if not items_local:
        confidence -= 15

    return {
        "documentType": doc_type,
        "merchant": merchant,
        "purchaseDate": purchase_date,
        "paymentMethod": payment_method,
        "categoryId": category_id,
        "totalLocal": round(total_local or 0.0, 2),
        "totalUSD": total_usd,
        "confidence": max(25, min(98, confidence)),
        "items": items_usd,
        "rawText": raw_text,
    }


def extract_text_from_image_bytes(image_bytes: bytes) -> Tuple[str, Optional[str]]:
    """
    Attempt server-side OCR if pytesseract + native Tesseract binary are installed.
    Otherwise return empty string and an informational status note so the client
    can seamlessly use its in-browser Tesseract.js OCR output.
    """
    try:
        import io
        from PIL import Image
        import pytesseract  # type: ignore

        img = Image.open(io.BytesIO(image_bytes))
        text = pytesseract.image_to_string(img)
        return text, None
    except Exception:
        return "", "Server Tesseract binary not installed; using browser Vision OCR engine."


def extract_text_from_pdf_bytes(pdf_bytes: bytes) -> Tuple[str, Optional[str]]:
    """
    Extract text from all pages of a PDF bill/receipt/statement using pypdf.
    """
    try:
        import io
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(pdf_bytes))
        chunks: List[str] = []
        for page in reader.pages:
            page_text = page.extract_text() or ""
            if page_text.strip():
                chunks.append(page_text)
        full_text = "\n".join(chunks).strip()
        if not full_text:
            return "", "This PDF appears to be scanned/image-only with no selectable text."
        return full_text, None
    except Exception as exc:
        return "", f"Could not read PDF: {exc}"
