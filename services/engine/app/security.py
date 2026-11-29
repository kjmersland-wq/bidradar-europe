import hashlib, hmac, os, time

MAX_SKEW = 300


def sign(secret: str, ts: str, body: bytes) -> str:
    return hmac.new(secret.encode(), ts.encode() + b"." + body, hashlib.sha256).hexdigest()


def verify(secret: str, ts: str, body: bytes, sig: str, now: float | None = None) -> bool:
    try:
        if abs((now or time.time()) - float(ts)) > MAX_SKEW:
            return False
    except ValueError:
        return False
    return hmac.compare_digest(sign(secret, ts, body), sig)


def secret() -> str:
    return os.environ.get("ENGINE_HMAC_SECRET", "")
