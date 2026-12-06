from urllib.parse import urlsplit
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.httpsredirect import HTTPSRedirectMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler as rate_limit_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIASGIMiddleware
from slowapi.util import get_remote_address
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from config import Config

__all__ = ["add_middlewares"]


def _to_origin(raw: str, port_override: int | None = None) -> str:
    """scheme://host[:port] — CORS allow_origins format"""
    p = urlsplit(str(raw))
    port = port_override or p.port
    netloc = f"{p.hostname}:{port}" if port else p.hostname
    return f"{p.scheme or 'http'}://{netloc}"


def _to_host(raw: str, port_override: int | None = None) -> str | None:
    """host[:port], no scheme — TrustedHost / ProxyHeaders format"""
    s = str(raw)
    p = urlsplit(s if "//" in s else f"//{s}")
    port = port_override or p.port
    return f"{p.hostname}:{port}" if port else p.hostname


def _build_origins(config: Config) -> list[str]:
    origins = [_to_origin(o) for o in config.runtime.allow_origins]
    if config.profile == "dev":
        origins += [
            _to_origin(o, config.runtime.port) for o in config.runtime.allow_origins
        ]
    return list(dict.fromkeys(origins))


def _build_hosts(config: Config) -> list[str]:
    hosts = [_to_host(o) for o in config.runtime.allow_origins]
    if config.profile == "dev":
        hosts += [
            _to_host(o, config.runtime.port) for o in config.runtime.allow_origins
        ]
    return list(dict.fromkeys(hosts))


def _add_rate_limit(app: FastAPI, config: Config) -> Limiter:
    limiter = Limiter(
        key_func=get_remote_address, default_limits=config.runtime.rate_limits
    )
    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, rate_limit_handler)  # pyright: ignore
    app.add_middleware(SlowAPIASGIMiddleware)
    return limiter


def _add_cors(app: FastAPI, config: Config, origins: list[str]) -> None:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_methods=config.runtime.allow_methods,
        allow_headers=["*"],
        allow_credentials=False,
    )


def _add_trusted_host(app: FastAPI, hosts: list[str]) -> None:
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=hosts)


def _add_https_redirect(app: FastAPI, config: Config) -> None:
    if config.runtime.enable_https_redirect and config.profile != "dev":
        app.add_middleware(HTTPSRedirectMiddleware)


def _add_proxy_headers(app: FastAPI, config: Config) -> None:
    app.add_middleware(ProxyHeadersMiddleware, trusted_hosts=config.runtime.proxy_hosts)


def add_middlewares(app: FastAPI, config: Config) -> None:
    """add order is reverse of execution order (last added = outermost):
    exec flow -> Proxy > HTTPSRedirect > TrustedHost > CORS > RateLimit > routes"""
    origins = _build_origins(config)
    hosts = _build_hosts(config)

    app.state.limiter = _add_rate_limit(app, config)
    _add_cors(app, config, origins)
    _add_trusted_host(app, hosts)
    _add_https_redirect(app, config)
    _add_proxy_headers(app, config)
