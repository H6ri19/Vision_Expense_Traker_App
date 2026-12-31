import base64
import json
import os
import secrets
from socket import socket
import socket as socket_module
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from urllib.parse import urlparse

from fastapi import Depends, FastAPI, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from database import db_session, init_db
from bill_parser import (
    detect_food_group,
    extract_text_from_image_bytes,
    extract_text_from_pdf_bytes,
    parse_document,
)
from security import (
    create_access_token,
    get_current_user,
    hash_password,
    serialize_user,
    verify_password,
)
from seed import seed_user_data

# Real cryptographic WebAuthn (Fingerprint / Windows Hello / Touch ID / Passkey)
try:
    from webauthn import (
        base64url_to_bytes,
        generate_authentication_options,
        generate_registration_options,
        options_to_json,
        verify_authentication_response,
        verify_registration_response,
    )
    from webauthn.helpers import bytes_to_base64url
    from webauthn.helpers.structs import (
        AuthenticatorAttachment,
        AuthenticatorSelectionCriteria,
        PublicKeyCredentialDescriptor,
        ResidentKeyRequirement,
        UserVerificationRequirement,
    )

    WEBAUTHN_AVAILABLE = True
except Exception:
    WEBAUTHN_AVAILABLE = False

app = FastAPI(title="Vision Expense Tracker API", version="2.0.0")

# Allow configuring exact CORS origins via CORS_ORIGINS env var (comma-separated).
# Defaults to "*" so mobile APK (Wi-Fi or internet) works with Bearer JWT auth.
_cors_env = os.environ.get("CORS_ORIGINS", "*").strip()
_allow_origins = [o.strip() for o in _cors_env.split(",") if o.strip()] if _cors_env != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allow_origins,
    allow_credentials=_allow_origins != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    init_db()


# ---------- Helpers ----------

def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _get_rp_origin(request: Request) -> tuple[str, str]:
    origin = request.headers.get("origin") or "http://localhost:5173"
    parsed = urlparse(origin)
    rp_id = parsed.hostname or "localhost"
    return rp_id, origin


def _serialize_tx(row: Any) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "title": row["title"],
        "merchant": row["merchant"],
        "amount": float(row["amount"]),
        "type": row["type"],
        "categoryId": row["category_id"],
        "date": row["date"],
        "paymentMethod": row["payment_method"],
        "notes": row["notes"],
        "receiptScanned": bool(row["receipt_scanned"]),
        "recurring": bool(row["recurring"]),
    }


def _serialize_item(row: Any) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "transactionId": row["transaction_id"],
        "itemName": row["item_name"],
        "price": float(row["price"]),
        "quantity": float(row["quantity"]),
        "purchaseDate": row["purchase_date"],
        "foodGroup": row["food_group"],
        "source": row["source"],
        "merchant": row["merchant"],
        "createdAt": row["created_at"],
    }


def _serialize_goal(row: Any) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "targetAmount": float(row["target_amount"]),
        "savedAmount": float(row["saved_amount"]),
        "deadline": row["deadline"],
        "color": row["color"],
    }


def _cleanup_expired_challenges() -> None:
    with db_session() as conn:
        conn.execute("DELETE FROM auth_challenges WHERE expires_at < ?", (time.time(),))


# ---------- Pydantic Models ----------

class RegisterRequest(BaseModel):
    fullName: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)
    loadSampleData: bool = True
    currency: str = "USD"


class LoginRequest(BaseModel):
    email: str
    password: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    code: str = Field(..., min_length=6, max_length=6)
    newPassword: str = Field(..., min_length=6, max_length=128)


class SettingsUpdateRequest(BaseModel):
    fullName: Optional[str] = None
    currency: Optional[str] = None
    theme: Optional[str] = None
    monthlyOverallBudget: Optional[float] = None


class TransactionPayload(BaseModel):
    title: str
    merchant: str = ""
    amount: float = Field(..., gt=0)
    type: str = Field(..., pattern="^(expense|income)$")
    categoryId: str
    date: str
    paymentMethod: str = "Card"
    notes: Optional[str] = None
    receiptScanned: bool = False
    recurring: bool = False


class ReceiptItemCreate(BaseModel):
    itemName: str = Field(..., min_length=1, max_length=120)
    price: float = Field(..., ge=0)
    quantity: float = Field(1.0, gt=0)
    purchaseDate: str
    foodGroup: Optional[str] = None
    source: str = "manual"
    merchant: str = ""
    transactionId: Optional[str] = None


class ReceiptItemBatchRequest(BaseModel):
    items: List[ReceiptItemCreate]
    createParentTransaction: bool = False
    transactionTitle: Optional[str] = None
    merchant: str = "Vision Grocery Scan"
    paymentMethod: str = "Card"


class ReceiptItemUpdate(BaseModel):
    itemName: Optional[str] = None
    price: Optional[float] = None
    quantity: Optional[float] = None
    purchaseDate: Optional[str] = None
    foodGroup: Optional[str] = None
    merchant: Optional[str] = None


class ParseAndSaveRequest(BaseModel):
    rawText: str = Field(..., min_length=2)
    currencyRate: float = Field(1.0, gt=0)
    autoSave: bool = True
    merchantOverride: Optional[str] = None
    dateOverride: Optional[str] = None
    categoryOverride: Optional[str] = None
    paymentMethodOverride: Optional[str] = None


class BudgetUpdateRequest(BaseModel):
    monthlyLimit: float = Field(..., ge=0)


class GoalCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    targetAmount: float = Field(..., gt=0)
    savedAmount: float = Field(0, ge=0)
    deadline: str
    color: str = "#6366f1"


class GoalContributeRequest(BaseModel):
    amount: float = Field(..., gt=0)


class WebAuthnRegisterVerifyRequest(BaseModel):
    credential: Dict[str, Any]
    deviceName: str = "Fingerprint Passkey"


class WebAuthnLoginOptionsRequest(BaseModel):
    email: Optional[str] = None


class WebAuthnLoginVerifyRequest(BaseModel):
    challengeId: str
    credential: Dict[str, Any]


# ---------- Health ----------

@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "backend": "Python FastAPI + SQLite",
        "webauthnAvailable": WEBAUTHN_AVAILABLE,
    }


# ---------- Auth Routes ----------

@app.post("/api/auth/register")
def register(payload: RegisterRequest) -> Dict[str, Any]:
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    pw_hash, salt = hash_password(payload.password)
    user_id = f"usr-{uuid.uuid4().hex[:10]}"
    now = _now_iso()

    with db_session() as conn:
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists. Please sign in.",
            )
        conn.execute(
            """
            INSERT INTO users (id, full_name, email, password_hash, password_salt, currency, theme, monthly_overall_budget, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 'light', 3800, ?)
            """,
            (user_id, payload.fullName.strip(), email, pw_hash, salt, payload.currency, now),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    if payload.loadSampleData:
        seed_user_data(user_id)

    token = create_access_token(user_id, email)
    return {"token": token, "user": serialize_user(row)}


@app.post("/api/auth/login")
def login(payload: LoginRequest) -> Dict[str, Any]:
    email = payload.email.strip().lower()
    with db_session() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
        if not row or not verify_password(payload.password, row["password_hash"], row["password_salt"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password.",
            )
        cred_count = conn.execute(
            "SELECT COUNT(*) AS c FROM webauthn_credentials WHERE user_id = ?",
            (row["id"],),
        ).fetchone()["c"]

    token = create_access_token(row["id"], row["email"])
    return {
        "token": token,
        "user": serialize_user(row),
        "hasFingerprint": cred_count > 0,
    }


@app.post("/api/auth/forgot-password")
def forgot_password(payload: ForgotPasswordRequest) -> Dict[str, Any]:
    email = payload.email.strip().lower()
    _cleanup_expired_challenges()
    with db_session() as conn:
        user_row = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if not user_row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No account found with that email address.",
            )
        code = f"{secrets.randbelow(900000) + 100000}"
        conn.execute("DELETE FROM auth_challenges WHERE email = ? AND kind = 'reset'", (email,))
        conn.execute(
            "INSERT INTO auth_challenges (id, user_id, email, challenge, kind, expires_at) VALUES (?, ?, ?, ?, 'reset', ?)",
            (f"rst-{uuid.uuid4().hex[:10]}", user_row["id"], email, code, time.time() + 900),
        )
    return {
        "sent": True,
        "message": "6-digit reset code generated (valid for 15 minutes).",
        "devResetCode": code,
    }


@app.post("/api/auth/reset-password")
def reset_password(payload: ResetPasswordRequest) -> Dict[str, Any]:
    email = payload.email.strip().lower()
    _cleanup_expired_challenges()
    with db_session() as conn:
        ch_row = conn.execute(
            """
            SELECT * FROM auth_challenges
            WHERE email = ? AND kind = 'reset' AND challenge = ? AND expires_at >= ?
            ORDER BY expires_at DESC LIMIT 1
            """,
            (email, payload.code.strip(), time.time()),
        ).fetchone()
        if not ch_row:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or expired 6-digit reset code.",
            )
        pw_hash, salt = hash_password(payload.newPassword)
        conn.execute(
            "UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?",
            (pw_hash, salt, ch_row["user_id"]),
        )
        conn.execute("DELETE FROM auth_challenges WHERE id = ?", (ch_row["id"],))
    return {"reset": True, "message": "Password updated! You can now sign in."}


@app.get("/api/auth/me")
def get_me(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    with db_session() as conn:
        cred_count = conn.execute(
            "SELECT COUNT(*) AS c FROM webauthn_credentials WHERE user_id = ?",
            (user["id"],),
        ).fetchone()["c"]
    return {"user": user, "fingerprintCount": cred_count}


@app.put("/api/auth/settings")
def update_settings(
    payload: SettingsUpdateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with db_session() as conn:
        conn.execute(
            """
            UPDATE users
            SET full_name = COALESCE(?, full_name),
                currency = COALESCE(?, currency),
                theme = COALESCE(?, theme),
                monthly_overall_budget = COALESCE(?, monthly_overall_budget)
            WHERE id = ?
            """,
            (
                payload.fullName.strip() if payload.fullName else None,
                payload.currency,
                payload.theme,
                payload.monthlyOverallBudget,
                user["id"],
            ),
        )
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
    return {"user": serialize_user(row)}


# ---------- WebAuthn Fingerprint / Passkey Routes ----------

@app.get("/api/auth/webauthn/credentials")
def list_webauthn_credentials(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT id, credential_id, device_name, sign_count, created_at
            FROM webauthn_credentials
            WHERE user_id = ?
            ORDER BY created_at DESC
            """,
            (user["id"],),
        ).fetchall()
    return {
        "available": WEBAUTHN_AVAILABLE,
        "credentials": [
            {
                "id": r["id"],
                "credentialId": r["credential_id"],
                "deviceName": r["device_name"],
                "signCount": r["sign_count"],
                "createdAt": r["created_at"],
            }
            for r in rows
        ],
    }


@app.delete("/api/auth/webauthn/credentials/{cred_row_id}")
def delete_webauthn_credential(
    cred_row_id: str,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with db_session() as conn:
        cur = conn.execute(
            "DELETE FROM webauthn_credentials WHERE id = ? AND user_id = ?",
            (cred_row_id, user["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Fingerprint credential not found.")
    return {"deleted": True}


@app.post("/api/auth/webauthn/register/options")
def webauthn_register_options(
    request: Request,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    if not WEBAUTHN_AVAILABLE:
        raise HTTPException(
            status_code=501,
            detail="WebAuthn package is not installed on the Python backend.",
        )

    _cleanup_expired_challenges()
    rp_id, _ = _get_rp_origin(request)

    with db_session() as conn:
        existing_rows = conn.execute(
            "SELECT credential_id FROM webauthn_credentials WHERE user_id = ?",
            (user["id"],),
        ).fetchall()

    exclude_creds = [
        PublicKeyCredentialDescriptor(id=base64url_to_bytes(r["credential_id"]))
        for r in existing_rows
    ]

    options = generate_registration_options(
        rp_id=rp_id,
        rp_name="Vision Expense Tracker",
        user_id=user["id"].encode("utf-8"),
        user_name=user["email"],
        user_display_name=user["fullName"],
        exclude_credentials=exclude_creds,
        authenticator_selection=AuthenticatorSelectionCriteria(
            authenticator_attachment=AuthenticatorAttachment.PLATFORM,
            user_verification=UserVerificationRequirement.PREFERRED,
            resident_key=ResidentKeyRequirement.PREFERRED,
        ),
    )

    challenge_b64 = bytes_to_base64url(options.challenge)
    with db_session() as conn:
        conn.execute(
            "INSERT INTO auth_challenges (id, user_id, email, challenge, kind, expires_at) VALUES (?, ?, ?, ?, 'register', ?)",
            (f"ch-{uuid.uuid4().hex[:10]}", user["id"], user["email"], challenge_b64, time.time() + 300),
        )

    return {"options": json.loads(options_to_json(options))}


@app.post("/api/auth/webauthn/register/verify")
def webauthn_register_verify(
    payload: WebAuthnRegisterVerifyRequest,
    request: Request,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    if not WEBAUTHN_AVAILABLE:
        raise HTTPException(status_code=501, detail="WebAuthn not available.")

    rp_id, origin = _get_rp_origin(request)
    with db_session() as conn:
        ch_row = conn.execute(
            """
            SELECT * FROM auth_challenges
            WHERE user_id = ? AND kind = 'register' AND expires_at >= ?
            ORDER BY expires_at DESC LIMIT 1
            """,
            (user["id"], time.time()),
        ).fetchone()
        if not ch_row:
            raise HTTPException(status_code=400, detail="Registration challenge expired. Try again.")

        try:
            verification = verify_registration_response(
                credential=payload.credential,
                expected_challenge=base64url_to_bytes(ch_row["challenge"]),
                expected_rp_id=rp_id,
                expected_origin=origin,
                require_user_verification=False,
            )
        except Exception as exc:
            raise HTTPException(
                status_code=400,
                detail=f"Fingerprint verification failed: {exc}",
            )

        conn.execute("DELETE FROM auth_challenges WHERE id = ?", (ch_row["id"],))
        cred_id_b64 = bytes_to_base64url(verification.credential_id)
        pub_key_b64 = base64.b64encode(verification.credential_public_key).decode("ascii")
        row_id = f"wa-{uuid.uuid4().hex[:10]}"
        transports = json.dumps(payload.credential.get("response", {}).get("transports", []))

        conn.execute(
            """
            INSERT INTO webauthn_credentials (id, user_id, credential_id, public_key, sign_count, device_name, transports, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                row_id,
                user["id"],
                cred_id_b64,
                pub_key_b64,
                int(verification.sign_count),
                payload.deviceName.strip() or "Fingerprint Passkey",
                transports,
                _now_iso(),
            ),
        )

    return {
        "verified": True,
        "credential": {
            "id": row_id,
            "credentialId": cred_id_b64,
            "deviceName": payload.deviceName.strip() or "Fingerprint Passkey",
        },
    }


@app.post("/api/auth/webauthn/login/options")
def webauthn_login_options(
    payload: WebAuthnLoginOptionsRequest,
    request: Request,
) -> Dict[str, Any]:
    if not WEBAUTHN_AVAILABLE:
        raise HTTPException(status_code=501, detail="WebAuthn not available.")

    _cleanup_expired_challenges()
    rp_id, _ = _get_rp_origin(request)
    email = payload.email.strip().lower() if payload.email else None

    allow_creds: List[PublicKeyCredentialDescriptor] = []
    with db_session() as conn:
        if email:
            user_row = conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
            if not user_row:
                raise HTTPException(status_code=404, detail="No account found for that email.")
            cred_rows = conn.execute(
                "SELECT credential_id FROM webauthn_credentials WHERE user_id = ?",
                (user_row["id"],),
            ).fetchall()
            if not cred_rows:
                raise HTTPException(
                    status_code=400,
                    detail="No fingerprint enrolled for this account yet. Sign in with password first, then enable Fingerprint in Settings.",
                )
            allow_creds = [
                PublicKeyCredentialDescriptor(id=base64url_to_bytes(r["credential_id"]))
                for r in cred_rows
            ]

    options = generate_authentication_options(
        rp_id=rp_id,
        allow_credentials=allow_creds if allow_creds else None,
        user_verification=UserVerificationRequirement.PREFERRED,
    )

    challenge_id = f"ch-{uuid.uuid4().hex[:10]}"
    challenge_b64 = bytes_to_base64url(options.challenge)
    with db_session() as conn:
        conn.execute(
            "INSERT INTO auth_challenges (id, user_id, email, challenge, kind, expires_at) VALUES (?, NULL, ?, ?, 'login', ?)",
            (challenge_id, email, challenge_b64, time.time() + 300),
        )

    return {
        "challengeId": challenge_id,
        "options": json.loads(options_to_json(options)),
    }


@app.post("/api/auth/webauthn/login/verify")
def webauthn_login_verify(
    payload: WebAuthnLoginVerifyRequest,
    request: Request,
) -> Dict[str, Any]:
    if not WEBAUTHN_AVAILABLE:
        raise HTTPException(status_code=501, detail="WebAuthn not available.")

    rp_id, origin = _get_rp_origin(request)
    raw_cred_id = payload.credential.get("id") or payload.credential.get("rawId")
    if not raw_cred_id:
        raise HTTPException(status_code=400, detail="Missing credential ID.")

    with db_session() as conn:
        ch_row = conn.execute(
            "SELECT * FROM auth_challenges WHERE id = ? AND kind = 'login' AND expires_at >= ?",
            (payload.challengeId, time.time()),
        ).fetchone()
        if not ch_row:
            raise HTTPException(status_code=400, detail="Login challenge expired. Try again.")

        cred_row = conn.execute(
            "SELECT * FROM webauthn_credentials WHERE credential_id = ?",
            (raw_cred_id,),
        ).fetchone()
        if not cred_row:
            raise HTTPException(
                status_code=401,
                detail="Unrecognized fingerprint credential. Please sign in with password.",
            )

        user_row = conn.execute(
            "SELECT * FROM users WHERE id = ?",
            (cred_row["user_id"],),
        ).fetchone()
        if not user_row:
            raise HTTPException(status_code=401, detail="Account not found.")

        try:
            verification = verify_authentication_response(
                credential=payload.credential,
                expected_challenge=base64url_to_bytes(ch_row["challenge"]),
                expected_rp_id=rp_id,
                expected_origin=origin,
                credential_public_key=base64.b64decode(cred_row["public_key"]),
                credential_current_sign_count=int(cred_row["sign_count"]),
                require_user_verification=False,
            )
        except Exception as exc:
            raise HTTPException(
                status_code=401,
                detail=f"Fingerprint verification failed: {exc}",
            )

        conn.execute("DELETE FROM auth_challenges WHERE id = ?", (ch_row["id"],))
        conn.execute(
            "UPDATE webauthn_credentials SET sign_count = ? WHERE id = ?",
            (int(verification.new_sign_count), cred_row["id"]),
        )

    token = create_access_token(user_row["id"], user_row["email"])
    return {"token": token, "user": serialize_user(user_row)}


# ---------- Transactions CRUD ----------

@app.get("/api/transactions")
def list_transactions(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC, created_at DESC",
            (user["id"],),
        ).fetchall()
    return {"transactions": [_serialize_tx(r) for r in rows]}


@app.post("/api/transactions")
def create_transaction(
    payload: TransactionPayload,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    tx_id = f"tx-{uuid.uuid4().hex[:10]}"
    now = _now_iso()
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO transactions
            (id, user_id, title, merchant, amount, type, category_id, date, payment_method, notes, receipt_scanned, recurring, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                tx_id,
                user["id"],
                payload.title.strip(),
                payload.merchant.strip() or payload.title.strip(),
                round(payload.amount, 4),
                payload.type,
                payload.categoryId,
                payload.date,
                payload.paymentMethod,
                payload.notes,
                1 if payload.receiptScanned else 0,
                1 if payload.recurring else 0,
                now,
            ),
        )
        row = conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone()
    return {"transaction": _serialize_tx(row)}


@app.put("/api/transactions/{tx_id}")
def update_transaction(
    tx_id: str,
    payload: TransactionPayload,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with db_session() as conn:
        cur = conn.execute(
            """
            UPDATE transactions
            SET title = ?, merchant = ?, amount = ?, type = ?, category_id = ?,
                date = ?, payment_method = ?, notes = ?, receipt_scanned = ?, recurring = ?
            WHERE id = ? AND user_id = ?
            """,
            (
                payload.title.strip(),
                payload.merchant.strip() or payload.title.strip(),
                round(payload.amount, 4),
                payload.type,
                payload.categoryId,
                payload.date,
                payload.paymentMethod,
                payload.notes,
                1 if payload.receiptScanned else 0,
                1 if payload.recurring else 0,
                tx_id,
                user["id"],
            ),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Transaction not found.")
        row = conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone()
    return {"transaction": _serialize_tx(row)}


@app.delete("/api/transactions/{tx_id}")
def delete_transaction(
    tx_id: str,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with db_session() as conn:
        cur = conn.execute(
            "DELETE FROM transactions WHERE id = ? AND user_id = ?",
            (tx_id, user["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Transaction not found.")
    return {"deleted": True}


@app.delete("/api/transactions")
def clear_all_transactions(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    with db_session() as conn:
        conn.execute("DELETE FROM receipt_items WHERE user_id = ?", (user["id"],))
        conn.execute("DELETE FROM transactions WHERE user_id = ?", (user["id"],))
    return {"cleared": True}


# ---------- Auto-Populated Receipt / Grocery Items Table ----------

@app.get("/api/receipt-items")
def list_receipt_items(
    search: Optional[str] = Query(None),
    foodGroup: Optional[str] = Query(None),
    source: Optional[str] = Query(None),
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    clauses = ["user_id = ?"]
    params: List[Any] = [user["id"]]

    if foodGroup and foodGroup != "all":
        clauses.append("food_group = ?")
        params.append(foodGroup)
    if source and source != "all":
        clauses.append("source = ?")
        params.append(source)
    if search and search.strip():
        like = f"%{search.strip().lower()}%"
        clauses.append("(LOWER(item_name) LIKE ? OR LOWER(merchant) LIKE ?)")
        params.extend([like, like])

    sql = f"SELECT * FROM receipt_items WHERE {' AND '.join(clauses)} ORDER BY purchase_date DESC, created_at DESC"
    with db_session() as conn:
        rows = conn.execute(sql, params).fetchall()
    return {"items": [_serialize_item(r) for r in rows]}


@app.post("/api/receipt-items/batch")
def add_receipt_items_batch(
    payload: ReceiptItemBatchRequest,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    if not payload.items:
        raise HTTPException(status_code=400, detail="No items provided.")

    now = _now_iso()
    created_tx: Optional[Dict[str, Any]] = None
    tx_id: Optional[str] = None
    created_items: List[Dict[str, Any]] = []

    with db_session() as conn:
        if payload.createParentTransaction:
            total = sum(i.price * i.quantity for i in payload.items)
            tx_date = payload.items[0].purchaseDate
            tx_id = f"tx-{uuid.uuid4().hex[:10]}"
            title = payload.transactionTitle or (
                f"{payload.items[0].itemName}"
                if len(payload.items) == 1
                else f"Grocery Vision ({len(payload.items)} items)"
            )
            notes = "Auto-logged items: " + ", ".join(
                f"{i.quantity:g}x {i.itemName} [{i.foodGroup or detect_food_group(i.itemName)}]"
                for i in payload.items
            )
            conn.execute(
                """
                INSERT INTO transactions
                (id, user_id, title, merchant, amount, type, category_id, date, payment_method, notes, receipt_scanned, recurring, created_at)
                VALUES (?, ?, ?, ?, ?, 'expense', 'food', ?, ?, ?, 1, 0, ?)
                """,
                (tx_id, user["id"], title, payload.merchant, max(0.01, round(total, 4)), tx_date, payload.paymentMethod, notes, now),
            )
            tx_row = conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone()
            created_tx = _serialize_tx(tx_row)

        for item in payload.items:
            item_id = f"item-{uuid.uuid4().hex[:10]}"
            fg = item.foodGroup or detect_food_group(item.itemName)
            conn.execute(
                """
                INSERT INTO receipt_items
                (id, user_id, transaction_id, item_name, price, quantity, purchase_date, food_group, source, merchant, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    item_id,
                    user["id"],
                    item.transactionId or tx_id,
                    item.itemName.strip(),
                    round(item.price, 4),
                    item.quantity,
                    item.purchaseDate,
                    fg,
                    item.source,
                    item.merchant or payload.merchant,
                    now,
                ),
            )
            row = conn.execute("SELECT * FROM receipt_items WHERE id = ?", (item_id,)).fetchone()
            created_items.append(_serialize_item(row))

    return {"items": created_items, "transaction": created_tx}


@app.put("/api/receipt-items/{item_id}")
def update_receipt_item(
    item_id: str,
    payload: ReceiptItemUpdate,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with db_session() as conn:
        existing = conn.execute(
            "SELECT * FROM receipt_items WHERE id = ? AND user_id = ?",
            (item_id, user["id"]),
        ).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Item not found.")

        conn.execute(
            """
            UPDATE receipt_items
            SET item_name = ?, price = ?, quantity = ?, purchase_date = ?, food_group = ?, merchant = ?
            WHERE id = ? AND user_id = ?
            """,
            (
                payload.itemName.strip() if payload.itemName is not None else existing["item_name"],
                round(payload.price, 4) if payload.price is not None else existing["price"],
                payload.quantity if payload.quantity is not None else existing["quantity"],
                payload.purchaseDate if payload.purchaseDate is not None else existing["purchase_date"],
                payload.foodGroup if payload.foodGroup is not None else existing["food_group"],
                payload.merchant if payload.merchant is not None else existing["merchant"],
                item_id,
                user["id"],
            ),
        )
        row = conn.execute("SELECT * FROM receipt_items WHERE id = ?", (item_id,)).fetchone()
    return {"item": _serialize_item(row)}


@app.delete("/api/receipt-items/{item_id}")
def delete_receipt_item(
    item_id: str,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with db_session() as conn:
        cur = conn.execute(
            "DELETE FROM receipt_items WHERE id = ? AND user_id = ?",
            (item_id, user["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Item not found.")
    return {"deleted": True}


# ---------- Auto-Parse Grocery Bill / Receipt / Payment Screenshot ----------

@app.post("/api/ocr/parse-and-save")
def ocr_parse_and_save(
    payload: ParseAndSaveRequest,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    parsed = parse_document(payload.rawText, currency_rate=payload.currencyRate)

    if payload.merchantOverride:
        parsed["merchant"] = payload.merchantOverride.strip()
    if payload.dateOverride:
        parsed["purchaseDate"] = payload.dateOverride
    if payload.categoryOverride:
        parsed["categoryId"] = payload.categoryOverride
    if payload.paymentMethodOverride:
        parsed["paymentMethod"] = payload.paymentMethodOverride

    saved_tx: Optional[Dict[str, Any]] = None
    saved_items: List[Dict[str, Any]] = []

    if payload.autoSave and (parsed["totalUSD"] > 0 or parsed["items"]):
        now = _now_iso()
        tx_id = f"tx-{uuid.uuid4().hex[:10]}"
        total_usd = parsed["totalUSD"] or sum(i["priceUSD"] for i in parsed["items"])
        item_count = len(parsed["items"])
        doc_label = {
            "grocery_bill": "Grocery Bill",
            "payment_screenshot": "Payment Screenshot",
            "receipt": "Receipt",
        }.get(parsed["documentType"], "Receipt")

        notes = f"Auto-parsed {doc_label} via Python backend ({item_count} item{'s' if item_count != 1 else ''}, {parsed['confidence']}% match)"

        with db_session() as conn:
            conn.execute(
                """
                INSERT INTO transactions
                (id, user_id, title, merchant, amount, type, category_id, date, payment_method, notes, receipt_scanned, recurring, created_at)
                VALUES (?, ?, ?, ?, ?, 'expense', ?, ?, ?, ?, 1, 0, ?)
                """,
                (
                    tx_id,
                    user["id"],
                    parsed["merchant"],
                    parsed["merchant"],
                    max(0.01, round(total_usd, 4)),
                    parsed["categoryId"],
                    parsed["purchaseDate"],
                    parsed["paymentMethod"],
                    notes,
                    now,
                ),
            )
            tx_row = conn.execute("SELECT * FROM transactions WHERE id = ?", (tx_id,)).fetchone()
            saved_tx = _serialize_tx(tx_row)

            for item in parsed["items"]:
                item_id = f"item-{uuid.uuid4().hex[:10]}"
                conn.execute(
                    """
                    INSERT INTO receipt_items
                    (id, user_id, transaction_id, item_name, price, quantity, purchase_date, food_group, source, merchant, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item_id,
                        user["id"],
                        tx_id,
                        item["itemName"],
                        round(item["priceUSD"], 4),
                        float(item["quantity"]),
                        parsed["purchaseDate"],
                        item["foodGroup"],
                        parsed["documentType"],
                        parsed["merchant"],
                        now,
                    ),
                )
                row = conn.execute("SELECT * FROM receipt_items WHERE id = ?", (item_id,)).fetchone()
                saved_items.append(_serialize_item(row))

    return {
        "parsed": parsed,
        "transaction": saved_tx,
        "savedItems": saved_items,
    }


@app.post("/api/ocr/upload")
async def ocr_upload_image(
    file: UploadFile = File(...),
    currencyRate: float = Form(1.0),
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    _ = user  # Authenticated endpoint
    content = await file.read()
    if len(content) > 12 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 12MB).")

    filename = (file.filename or "").lower()
    content_type = (file.content_type or "").lower()
    is_pdf = content_type == "application/pdf" or filename.endswith(".pdf")

    if is_pdf:
        text, note = extract_text_from_pdf_bytes(content)
        if text.strip():
            return {
                "serverOcrUsed": True,
                "fileType": "pdf",
                "parsed": parse_document(text, currency_rate=currencyRate),
                "note": None,
            }
        return {
            "serverOcrUsed": False,
            "fileType": "pdf",
            "parsed": None,
            "note": note or "No text extracted from PDF.",
        }

    text, note = extract_text_from_image_bytes(content)
    if text.strip():
        return {
            "serverOcrUsed": True,
            "fileType": "image",
            "parsed": parse_document(text, currency_rate=currencyRate),
            "note": None,
        }
    return {
        "serverOcrUsed": False,
        "fileType": "image",
        "parsed": None,
        "note": note,
    }


# ---------- Multimodal AI Food Vision Identifier (Gemini Vision) ----------

@app.post("/api/vision/identify")
async def vision_identify_food(
    request: Request,
    file: UploadFile = File(...),
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    _ = user
    api_key = (
        request.headers.get("x-gemini-key", "").strip()
        or os.environ.get("GEMINI_API_KEY", "").strip()
    )
    if not api_key:
        return {
            "configured": False,
            "item": None,
            "message": "No Gemini API key configured. Add a free key in Food Vision AI or set GEMINI_API_KEY in backend.",
        }

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large (max 10MB).")

    mime_type = file.content_type or "image/jpeg"
    img_b64 = base64.b64encode(content).decode("ascii")

    prompt = (
        "Identify the main vegetable, fruit, meat, seafood, or grocery food item in this image "
        "(be very specific, e.g., 'Red Onion', 'Tomato', 'Garlic', 'Broccoli', 'Chicken Breast', 'Salmon Fillet'). "
        "Respond strictly with valid JSON containing these keys only:\n"
        '{"name": "Item Name", "group": "Vegetable|Fruit|Meat & Seafood|Bakery & Pantry|Unknown", '
        '"confidence": 95, "estimatedPriceUSD": 1.99, "unit": "lb", '
        '"tip": "Short freshness/storage tip", "emoji": "🧅"}'
    )

    body = json.dumps(
        {
            "contents": [
                {
                    "parts": [
                        {"text": prompt},
                        {"inline_data": {"mime_type": mime_type, "data": img_b64}},
                    ]
                }
            ],
            "generationConfig": {
                # "temperature": 0.1,
                "responseMimeType": "application/json",
            },
        }
    ).encode("utf-8")

    
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key={api_key}"
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )

    max_retries = 3
    result = None

    for attempt in range(max_retries):
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                result = json.loads(resp.read().decode("utf-8"))
            break

        except urllib.error.HTTPError as exc:
            err_text = exc.read().decode("utf-8", errors="ignore")

            if exc.code in (429, 500, 502, 503, 504):
                if attempt < max_retries - 1:
                    wait_seconds = 2 ** attempt
                    print(
                        f"Gemini error {exc.code}. "
                        f"Retrying in {wait_seconds} seconds..."
                    )
                    time.sleep(wait_seconds)
                    continue

            raise HTTPException(
                status_code=502,
                detail=f"Gemini API error ({exc.code}): {err_text[:300]}"
            )

        except (socket_module.timeout, TimeoutError):
            if attempt < max_retries - 1:
                time.sleep(2 ** attempt)
                continue

            raise HTTPException(
                status_code=504,
                detail="Gemini Vision API timed out after retries."
            )

        except urllib.error.URLError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Gemini connection failed: {exc.reason}"
            )

        except OSError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Network error: {exc}"
            )

    if result is None:
        raise HTTPException(
            status_code=503,
            detail="Gemini is temporarily unavailable. Please try again."
        )

    try:
        text_out = result["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text_out)

    except (KeyError, IndexError, TypeError, ValueError) as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Invalid Gemini response: {exc}"
        )

    valid_groups = {"Vegetable", "Fruit", "Meat & Seafood", "Bakery & Pantry", "Unknown"}
    group = parsed.get("group", "Unknown")
    if group not in valid_groups:
        group = "Unknown"

    return {
        "configured": True,
        "item": {
            "name": str(parsed.get("name", "Grocery Item")).strip(),
            "rawLabel": f"Gemini Vision: {parsed.get('name', '')}",
            "group": group,
            "confidence": int(max(1, min(99, float(parsed.get("confidence", 92))))),
            "estimatedPriceUSD": float(parsed.get("estimatedPriceUSD", 2.99)),
            "unit": str(parsed.get("unit", "lb")),
            "tip": str(parsed.get("tip", "Store in a cool, dry place or refrigerate for freshness.")),
            "emoji": str(parsed.get("emoji", "🥬")),
            "matchedCatalog": True,
        },
        "message": None,
    }

# ---------- Budgets & Savings Goals ----------

@app.get("/api/budgets")
def list_budgets(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT category_id, monthly_limit FROM budgets WHERE user_id = ?",
            (user["id"],),
        ).fetchall()
    return {
        "budgets": [
            {"categoryId": r["category_id"], "monthlyLimit": float(r["monthly_limit"])}
            for r in rows
        ]
    }


@app.put("/api/budgets/{category_id}")
def upsert_budget(
    category_id: str,
    payload: BudgetUpdateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO budgets (user_id, category_id, monthly_limit)
            VALUES (?, ?, ?)
            ON CONFLICT(user_id, category_id) DO UPDATE SET monthly_limit = excluded.monthly_limit
            """,
            (user["id"], category_id, round(payload.monthlyLimit, 4)),
        )
    return {"categoryId": category_id, "monthlyLimit": round(payload.monthlyLimit, 4)}


@app.get("/api/goals")
def list_goals(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM savings_goals WHERE user_id = ? ORDER BY created_at ASC",
            (user["id"],),
        ).fetchall()
    return {"goals": [_serialize_goal(r) for r in rows]}


@app.post("/api/goals")
def create_goal(
    payload: GoalCreateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    goal_id = f"goal-{uuid.uuid4().hex[:10]}"
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO savings_goals (id, user_id, name, target_amount, saved_amount, deadline, color, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                goal_id,
                user["id"],
                payload.name.strip(),
                round(payload.targetAmount, 4),
                round(payload.savedAmount, 4),
                payload.deadline,
                payload.color,
                _now_iso(),
            ),
        )
        row = conn.execute("SELECT * FROM savings_goals WHERE id = ?", (goal_id,)).fetchone()
    return {"goal": _serialize_goal(row)}


@app.post("/api/goals/{goal_id}/contribute")
def contribute_goal(
    goal_id: str,
    payload: GoalContributeRequest,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM savings_goals WHERE id = ? AND user_id = ?",
            (goal_id, user["id"]),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Goal not found.")
        new_saved = min(float(row["target_amount"]) * 1.5, float(row["saved_amount"]) + payload.amount)
        conn.execute(
            "UPDATE savings_goals SET saved_amount = ? WHERE id = ?",
            (round(new_saved, 4), goal_id),
        )
        updated = conn.execute("SELECT * FROM savings_goals WHERE id = ?", (goal_id,)).fetchone()
    return {"goal": _serialize_goal(updated)}


@app.delete("/api/goals/{goal_id}")
def delete_goal(
    goal_id: str,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    with db_session() as conn:
        cur = conn.execute(
            "DELETE FROM savings_goals WHERE id = ? AND user_id = ?",
            (goal_id, user["id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Goal not found.")
    return {"deleted": True}


# ---------- Data Reset / Export / Import ----------

@app.post("/api/data/reset-demo")
def reset_demo_data(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    with db_session() as conn:
        conn.execute("DELETE FROM receipt_items WHERE user_id = ?", (user["id"],))
        conn.execute("DELETE FROM transactions WHERE user_id = ?", (user["id"],))
        conn.execute("DELETE FROM budgets WHERE user_id = ?", (user["id"],))
        conn.execute("DELETE FROM savings_goals WHERE user_id = ?", (user["id"],))
    seed_user_data(user["id"])
    return {"reset": True}


@app.get("/api/data/export")
def export_all_data(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    with db_session() as conn:
        txs = conn.execute("SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC", (user["id"],)).fetchall()
        items = conn.execute("SELECT * FROM receipt_items WHERE user_id = ? ORDER BY purchase_date DESC", (user["id"],)).fetchall()
        budgets = conn.execute("SELECT category_id, monthly_limit FROM budgets WHERE user_id = ?", (user["id"],)).fetchall()
        goals = conn.execute("SELECT * FROM savings_goals WHERE user_id = ?", (user["id"],)).fetchall()

    return {
        "user": user,
        "transactions": [_serialize_tx(r) for r in txs],
        "receiptItems": [_serialize_item(r) for r in items],
        "budgets": [{"categoryId": r["category_id"], "monthlyLimit": float(r["monthly_limit"])} for r in budgets],
        "goals": [_serialize_goal(r) for r in goals],
    }


if __name__ == "__main__":
    import socket
    import uvicorn

    port = int(os.environ.get("PORT", "8000"))
    host = os.environ.get("HOST", "0.0.0.0")

    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        local_ip = s.getsockname()[0]
        s.close()
    except Exception:
        local_ip = "127.0.0.1"

    print("=" * 56)
    print("  Vision Expense Tracker API (Wi-Fi & Internet Ready)")
    print(f"  PC / Local URL : http://127.0.0.1:{port}")
    print(f"  Mobile Wi-Fi   : http://{local_ip}:{port}")
    print(f"  Health Check   : http://{local_ip}:{port}/api/health")
    print("=" * 56)

    uvicorn.run("main:app", host=host, port=port, reload=False)
