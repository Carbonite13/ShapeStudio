"""test_proxy_headers.py"""

import pytest
from httpx import AsyncClient, ASGITransport
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware
from starlette.applications import Starlette
from starlette.responses import JSONResponse
from starlette.routing import Route


async def echo_scope(request):
    """route that reflects back what the middleware left in scope"""
    return JSONResponse(
        {
            "client": request.scope["client"],
            "scheme": request.scope["scheme"],
        }
    )


def build_app(trusted_hosts):
    inner = Starlette(routes=[Route("/", echo_scope)])
    return ProxyHeadersMiddleware(inner, trusted_hosts=trusted_hosts)  # pyright: ignore


async def _call(app, headers=None, client=("203.0.113.5", 12345)):
    """helper: fire a request with a spoofed direct-connection client ip"""
    transport = ASGITransport(app=app, client=client)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        return await ac.get("/", headers=headers or {})


@pytest.mark.asyncio
async def test_trusted_proxy_rewrites_client_and_scheme():
    """direct peer IS trusted -> forwarded headers are honored"""
    app = build_app(trusted_hosts=["203.0.113.5"])
    resp = await _call(
        app,
        headers={
            "x-forwarded-for": "198.51.100.9",
            "x-forwarded-proto": "https",
        },
    )
    body = resp.json()
    assert body["client"][0] == "198.51.100.9"
    assert body["scheme"] == "https"


@pytest.mark.asyncio
async def test_untrusted_proxy_headers_are_ignored():
    """security boundary: direct peer NOT trusted -> spoofed headers must be dropped"""
    app = build_app(trusted_hosts=["10.0.0.1"])  # 203.0.113.5 is not in this list
    resp = await _call(
        app,
        headers={
            "x-forwarded-for": "198.51.100.9",
            "x-forwarded-proto": "https",
        },
    )
    body = resp.json()
    assert body["client"][0] == "203.0.113.5"  # untouched, real TCP peer
    assert body["scheme"] == "http"  # untouched


@pytest.mark.asyncio
async def test_trusted_proxy_with_no_forwarded_headers():
    """trusted peer but no headers sent -> falls back to original values"""
    app = build_app(trusted_hosts=["203.0.113.5"])
    resp = await _call(app)
    body = resp.json()
    assert body["client"][0] == "203.0.113.5"
    assert body["scheme"] == "http"


@pytest.mark.asyncio
async def test_forwarded_chain_takes_first_ip():
    """multiple proxy hops -> leftmost IP is the real client"""
    app = build_app(trusted_hosts=["203.0.113.5"])
    resp = await _call(
        app,
        headers={
            "x-forwarded-for": "198.51.100.9, 10.0.0.2, 10.0.0.3",
        },
    )
    assert resp.json()["client"][0] == "198.51.100.9"


@pytest.mark.asyncio
async def test_wildcard_trusts_any_peer():
    """trusted_hosts=['*'] -> even an arbitrary peer ip is honored"""
    app = build_app(trusted_hosts=["*"])
    resp = await _call(
        app, headers={"x-forwarded-for": "198.51.100.9"}, client=("1.2.3.4", 1)
    )
    assert resp.json()["client"][0] == "198.51.100.9"
