import os
import secrets
import time

import bcrypt
import jwt
from fastapi import Header, HTTPException

from db import DATA_DIR, run

def _secret():
    s = os.getenv("SECRET_KEY")
    if s:
        return s
    p = DATA_DIR / "secret.key"  # generated once, so tokens survive restarts
    if not p.exists():
        p.write_text(secrets.token_hex(32))
    return p.read_text().strip()

SECRET, ALGO, TTL = _secret(), "HS256", 24 * 3600

def hash_pw(pw):
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def check_pw(pw, hashed):
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except ValueError:
        return False

def make_token(uid):
    return jwt.encode({"sub": str(uid), "exp": int(time.time()) + TTL}, SECRET, algorithm=ALGO)

def current_user(authorization: str = Header(None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Please log in.")
    try:
        data = jwt.decode(authorization[7:], SECRET, algorithms=[ALGO])
        uid = int(data["sub"])
    except (jwt.PyJWTError, ValueError, KeyError):
        raise HTTPException(401, "Session expired. Please log in again.")
    user = run("SELECT id, email, name FROM users WHERE id=?", (uid,), "one")
    if not user:
        raise HTTPException(401, "Account not found.")
    return user
