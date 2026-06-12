"""Comprehensive system test suite."""
import sys, os, json, time, asyncio, signal, subprocess

sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))
os.environ['SECRET_KEY'] = 'test-secret-key-for-system-testing-1234567890'
os.environ['USE_SQLITE'] = 'true'

results = {"passed": 0, "failed": 0, "tests": []}

def test(name, status, detail=""):
    if status:
        results["passed"] += 1
        results["tests"].append(f"  OK   {name}")
    else:
        results["failed"] += 1
        results["tests"].append(f"  FAIL {name}: {detail}")

async def main():
    print("=== SYSTEM TEST SUITE ===\n")

    print("[Phase 1] Backend Import Validation")
    from app.core.config import settings
    test("Config loads", settings.SECRET_KEY)
    test("API V1 prefix", settings.API_V1_STR == "/api/v1")
    test("HS256 algorithm", settings.ALGORITHM == "HS256")
    test("Auth rate limit 10/60", settings.RATE_LIMIT_AUTH_MAX == 10)

    from app.core.security import (
        verify_password, get_password_hash, create_access_token,
        create_refresh_token, decode_token, hash_token, generate_secure_key
    )
    hp = get_password_hash("SecurePass123!")
    test("Password hash/verify", verify_password("SecurePass123!", hp))
    test("Password wrong reject", not verify_password("WrongPass!", hp))
    at = create_access_token(1)
    dp = decode_token(at)
    test("Access token decode", dp is not None)
    test("Access token type", dp["type"] == "access")
    test("Access token subject", dp["sub"] == "1")
    test("Access token has JTI", "jti" in dp)
    test("Access token has IAT", "iat" in dp)
    rt = create_refresh_token(1)
    dp2 = decode_token(rt)
    test("Refresh token type", dp2["type"] == "refresh")
    test("Refresh token has JTI", "jti" in dp2)
    th = hash_token("test-jti-value")
    test("SHA-256 hash length", len(th) == 64)
    sk = generate_secure_key()
    test("Secure key length > 32", len(sk) >= 32)

    from app.core.rate_limiter import SlidingWindowRateLimiter
    limiter = SlidingWindowRateLimiter()
    for i in range(10):
        allowed = await limiter.check_rate_limit("test:test", 10, 60, raise_on_limit=False)
    blocked = await limiter.check_rate_limit("test:test", 10, 60, raise_on_limit=False)
    test("Rate limiter blocks at 11th request", not blocked)

    print("\n[Phase 2] Model & Schema Validation")
    from app.models import User, Role, Permission, Conversation, Message, RefreshToken
    from app.schemas.auth import LoginRequest
    from pydantic import ValidationError
    try:
        LoginRequest(username="test", password="test12345")
        test("Login schema valid", True)
    except Exception as e:
        test("Login schema valid", False, str(e))
    try:
        LoginRequest(username="test", password="short")
        test("Password min_length=8", False)
    except ValidationError:
        test("Password min_length=8 enforced", True)
    try:
        LoginRequest(username="test", password="a" * 129)
        test("Password max_length=128", False)
    except ValidationError:
        test("Password max_length=128 enforced", True)

    print("\n[Phase 3] Database Setup + API Response Validation")
    from app.main import app
    from app.core.database import engine, Base
    from fastapi.testclient import TestClient

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    client = TestClient(app)

    endpoints = [
        ("GET", "/health", 200),
        ("GET", "/api/v1/health/", 200),
        ("GET", "/", 200),
        ("POST", "/api/v1/auth/login", 422, {"username": "test", "password": "short"}),
        ("POST", "/api/v1/auth/login", 401, {"username": "test", "password": "test12345"}),
        ("GET", "/api/v1/health/system", 401),
        ("GET", "/api/v1/roles/", 401),
        ("GET", "/api/v1/activity-logs/", 401),
        ("GET", "/api/v1/analytics/dashboard", 401),
        ("GET", "/api/v1/chats/", 401),
        ("GET", "/api/v1/contacts/", 401),
        ("GET", "/api/v1/tickets/", 401),
        ("GET", "/api/v1/notifications/", 401),
        ("GET", "/api/v1/whatsapp/status", 401),
        ("POST", "/api/v1/uploads/", 401),
        ("POST", "/api/v1/ai/chat", 401),
        ("POST", "/api/v1/auth/change-password", 401, {"current_password": "x", "new_password": "test12345"}),
    ]
    for ep in endpoints:
        method, path, expected = ep[0], ep[1], ep[2]
        body = ep[3] if len(ep) > 3 else None
        try:
            if method == "GET":
                resp = client.get(path)
            elif method == "POST":
                resp = client.post(path, json=body or {})
            else:
                continue
            test(f"{method} {path} -> {resp.status_code}", resp.status_code == expected,
                 f"got {resp.status_code}, expected {expected}")
        except Exception as e:
            test(f"{method} {path}", False, str(e))

    print("\n[Phase 4] Response Body Validation")
    resp = client.get("/health")
    data = resp.json()
    test("Health response has status", data.get("status") == "healthy")
    test("Health response has version", "version" in data)

    resp = client.get("/")
    data = resp.json()
    test("Root has name", "name" in data)
    test("Root has docs", "docs" in data)

    resp = client.get("/api/v1/health/")
    data = resp.json()
    test("Health has status", data.get("status") == "healthy")

    resp = client.get("/openapi.json")
    schema = resp.json()
    paths_count = len(schema.get("paths", {}))
    test(f"OpenAPI schema has {paths_count} paths", paths_count > 50)

    print("\n[Phase 5] Security Headers")
    resp = client.get("/health")
    headers = resp.headers
    sec_checks = [
        ("x-content-type-options", "nosniff"),
        ("x-frame-options", "DENY"),
        ("x-xss-protection", "1; mode=block"),
        ("strict-transport-security", "max-age=63072000"),
        ("content-security-policy", "default-src 'self'"),
        ("referrer-policy", "strict-origin-when-cross-origin"),
        ("cache-control", "no-store"),
        ("permissions-policy", "accelerometer=()"),
        ("cross-origin-resource-policy", "same-origin"),
    ]
    for h, val in sec_checks:
        hv = headers.get(h, "")
        test(f"Security header: {h}", val in hv)

    print("\n[Phase 6] Database & Model Integrity")
    from app.core.database import engine, Base
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        test("Database tables created", True)
    except Exception as e:
        test("Database tables created", False, str(e))
        import warnings
        warnings.warn(f"DB error (expected with SQLite test): {e}")

    from app.models import __all__ as model_list
    test(f"All {len(model_list)} models registered", len(model_list) >= 17)

    print("\n[Phase 7] Route Registration Completeness")
    route_paths = [r.path for r in app.routes]
    required_prefixes = [
        "/api/v1/auth", "/api/v1/users", "/api/v1/chats", "/api/v1/contacts",
        "/api/v1/tickets", "/api/v1/broadcasts", "/api/v1/ai-settings",
        "/api/v1/analytics", "/api/v1/uploads", "/api/v1/notifications",
        "/api/v1/ai", "/api/v1/health", "/api/v1/activity-logs", "/api/v1/roles",
        "/api/v1/whatsapp", "/ws",
    ]
    for prefix in required_prefixes:
        found = any(p.startswith(prefix) for p in route_paths)
        test(f"Route prefix {prefix}", found)

    print("\n=== SUMMARY ===")
    for r in results["tests"]:
        print(r)
    total = results["passed"] + results["failed"]
    print(f"\nTotal: {total} | Passed: {results['passed']} | Failed: {results['failed']}")
    
    if results["failed"] > 0:
        sys.exit(1)

if __name__ == "__main__":
    asyncio.run(main())
