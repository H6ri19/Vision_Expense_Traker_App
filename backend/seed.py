import uuid
from datetime import date, datetime, timedelta, timezone

from database import db_session


def _days_ago(n: int) -> str:
    return (date.today() - timedelta(days=n)).isoformat()


def _month_day(months_back: int, day: int) -> str:
    today = date.today()
    y, m = today.year, today.month - months_back
    while m <= 0:
        m += 12
        y -= 1
    if m == 12:
        max_day = 31
    else:
        max_day = (date(y, m + 1, 1) - timedelta(days=1)).day
    d = date(y, m, min(day, max_day))
    if months_back == 0 and d > today:
        return today.isoformat()
    return d.isoformat()


def seed_user_data(user_id: str) -> None:
    now = datetime.now(timezone.utc).isoformat()

    budgets = [
        ("housing", 1500.0),
        ("food", 650.0),
        ("transport", 260.0),
        ("shopping", 400.0),
        ("utilities", 220.0),
        ("health", 180.0),
        ("entertainment", 150.0),
        ("software", 120.0),
    ]

    goals = [
        ("Emergency Fund (6 mo)", 18000.0, 12450.0, "2027-08-31", "#10b981"),
        ("Japan Autumn Trip", 4200.0, 2780.0, "2027-10-15", "#6366f1"),
        ("MacBook Pro Upgrade", 2400.0, 1620.0, "2027-04-30", "#0ea5e9"),
    ]

    tx_wf_id = f"tx-{uuid.uuid4().hex[:8]}"
    tx_bb_id = f"tx-{uuid.uuid4().hex[:8]}"
    tx_upi_id = f"tx-{uuid.uuid4().hex[:8]}"

    transactions = [
        (f"tx-{uuid.uuid4().hex[:8]}", "Monthly Salary", "Northstar Systems Inc.", 5400.0, "income", "salary", _month_day(0, 1), "Bank Transfer", "Net payroll deposit", 0, 1),
        (f"tx-{uuid.uuid4().hex[:8]}", "Apartment Rent", "Oakridge Residences", 1450.0, "expense", "housing", _month_day(0, 2), "Bank Transfer", None, 0, 1),
        (tx_wf_id, "Whole Foods Groceries", "Whole Foods Market", 68.72, "expense", "food", _days_ago(1), "Card", "Auto-imported grocery bill (6 items)", 1, 0),
        (tx_bb_id, "Coffee & Bakery", "Blue Bottle Coffee", 16.25, "expense", "food", _days_ago(2), "Digital Wallet", "Auto-scanned receipt", 1, 0),
        (tx_upi_id, "Fresh Produce Payment", "GreenValley Mart", 24.50, "expense", "food", _days_ago(3), "UPI", "Auto-imported payment screenshot", 1, 0),
        (f"tx-{uuid.uuid4().hex[:8]}", "Electric & Gas Bill", "MetroGrid Energy", 118.40, "expense", "utilities", _days_ago(4), "Bank Transfer", None, 0, 1),
        (f"tx-{uuid.uuid4().hex[:8]}", "UI Design Sprint", "Verve Studio", 950.0, "income", "freelance", _days_ago(5), "Bank Transfer", "Landing page milestone", 0, 0),
        (f"tx-{uuid.uuid4().hex[:8]}", "Fiber Internet", "Sonic Broadband", 65.0, "expense", "utilities", _days_ago(6), "Card", None, 0, 1),
        (f"tx-{uuid.uuid4().hex[:8]}", "Winter Running Shoes", "Nike Store", 168.0, "expense", "shopping", _days_ago(7), "Card", None, 1, 0),
        (f"tx-{uuid.uuid4().hex[:8]}", "Fuel Refill", "Shell Station #214", 58.75, "expense", "transport", _days_ago(8), "Card", None, 1, 0),
        (f"tx-{uuid.uuid4().hex[:8]}", "Gym Membership", "Kinetic Athletics", 79.0, "expense", "health", _month_day(0, 3), "Card", None, 0, 1),
        (f"tx-{uuid.uuid4().hex[:8]}", "Cloud & AI Tools", "OpenAI / Vercel", 44.0, "expense", "software", _days_ago(9), "Card", None, 0, 1),
        (f"tx-{uuid.uuid4().hex[:8]}", "Streaming Bundle", "Spotify + Netflix", 32.98, "expense", "entertainment", _month_day(0, 4), "Card", None, 0, 1),
        # Previous month
        (f"tx-{uuid.uuid4().hex[:8]}", "Monthly Salary", "Northstar Systems Inc.", 5400.0, "income", "salary", _month_day(1, 1), "Bank Transfer", None, 0, 1),
        (f"tx-{uuid.uuid4().hex[:8]}", "Apartment Rent", "Oakridge Residences", 1450.0, "expense", "housing", _month_day(1, 2), "Bank Transfer", None, 0, 1),
        (f"tx-{uuid.uuid4().hex[:8]}", "Groceries & Dining", "Whole Foods & Cafes", 580.40, "expense", "food", _month_day(1, 14), "Card", None, 0, 0),
        (f"tx-{uuid.uuid4().hex[:8]}", "Commute & Fuel", "Shell / Uber", 192.50, "expense", "transport", _month_day(1, 11), "Card", None, 0, 0),
        (f"tx-{uuid.uuid4().hex[:8]}", "Utilities & Internet", "MetroGrid / Sonic", 174.20, "expense", "utilities", _month_day(1, 8), "Bank Transfer", None, 0, 0),
        # 2 months ago
        (f"tx-{uuid.uuid4().hex[:8]}", "Monthly Salary", "Northstar Systems Inc.", 5250.0, "income", "salary", _month_day(2, 1), "Bank Transfer", None, 0, 1),
        (f"tx-{uuid.uuid4().hex[:8]}", "Apartment Rent", "Oakridge Residences", 1450.0, "expense", "housing", _month_day(2, 2), "Bank Transfer", None, 0, 1),
        (f"tx-{uuid.uuid4().hex[:8]}", "Groceries & Restaurants", "Various Merchants", 515.0, "expense", "food", _month_day(2, 15), "Card", None, 0, 0),
        (f"tx-{uuid.uuid4().hex[:8]}", "Travel & Fuel", "Delta / Shell", 248.0, "expense", "transport", _month_day(2, 18), "Card", None, 0, 0),
    ]

    sample_items = [
        (tx_wf_id, "Organic Avocados (4)", 7.99, 4.0, _days_ago(1), "Fruit", "grocery_bill", "Whole Foods Market"),
        (tx_wf_id, "Atlantic Salmon Fillet", 18.50, 1.0, _days_ago(1), "Meat & Seafood", "grocery_bill", "Whole Foods Market"),
        (tx_wf_id, "Fresh Broccoli Head", 4.98, 2.0, _days_ago(1), "Vegetable", "grocery_bill", "Whole Foods Market"),
        (tx_wf_id, "Sourdough Boule", 6.49, 1.0, _days_ago(1), "Bakery & Pantry", "grocery_bill", "Whole Foods Market"),
        (tx_wf_id, "Greek Yogurt 32oz", 6.99, 1.0, _days_ago(1), "Bakery & Pantry", "grocery_bill", "Whole Foods Market"),
        (tx_wf_id, "Fresh Strawberries Pack", 9.49, 1.0, _days_ago(1), "Fruit", "grocery_bill", "Whole Foods Market"),
        (tx_bb_id, "Grande Oat Latte", 6.25, 1.0, _days_ago(2), "Bakery & Pantry", "receipt", "Blue Bottle Coffee"),
        (tx_bb_id, "Almond Croissant", 4.50, 1.0, _days_ago(2), "Bakery & Pantry", "receipt", "Blue Bottle Coffee"),
        (tx_upi_id, "GreenValley Mart UPI Payment", 24.50, 1.0, _days_ago(3), "Vegetable", "payment_screenshot", "GreenValley Mart"),
    ]

    with db_session() as conn:
        for cat_id, limit in budgets:
            conn.execute(
                "INSERT OR REPLACE INTO budgets (user_id, category_id, monthly_limit) VALUES (?, ?, ?)",
                (user_id, cat_id, limit),
            )
        for name, target, saved, deadline, color in goals:
            conn.execute(
                """
                INSERT INTO savings_goals (id, user_id, name, target_amount, saved_amount, deadline, color, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (f"goal-{uuid.uuid4().hex[:8]}", user_id, name, target, saved, deadline, color, now),
            )
        for t in transactions:
            conn.execute(
                """
                INSERT INTO transactions
                (id, user_id, title, merchant, amount, type, category_id, date, payment_method, notes, receipt_scanned, recurring, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (t[0], user_id, t[1], t[2], t[3], t[4], t[5], t[6], t[7], t[8], t[9], t[10], now),
            )
        for item in sample_items:
            conn.execute(
                """
                INSERT INTO receipt_items
                (id, user_id, transaction_id, item_name, price, quantity, purchase_date, food_group, source, merchant, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (f"item-{uuid.uuid4().hex[:8]}", user_id, item[0], item[1], item[2], item[3], item[4], item[5], item[6], item[7], now),
            )
