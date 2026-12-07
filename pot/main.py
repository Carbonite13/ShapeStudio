# pyright: reportAttributeAccessIssue=false

from fastapi import FastAPI, Request
from opentelemetry.trace.status import StatusCode
from starlette.exceptions import HTTPException as starletteHTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pydantic_settings import BaseSettings
from typing import Callable
import logging, uvicorn
from urllib3.util import parse_url

from api.v1.routes import debugRouter, pageRouter, healthRouter
from middleware import add_middlewares
from config import config

__all__ = ["create_app", "serve"]

log = logging.getLogger("main")
log.setLevel(logging.DEBUG)


def create_app(config: BaseSettings = config) -> FastAPI:
    """
    App generator factory
    """

    app = FastAPI(
        title=config.meta.name,
        debug=True if config.profile == "dev" else False,
        description=config.meta.description,
    )

    # include middlewares
    add_middlewares(app, config)

    # include routers
    app.include_router(healthRouter, prefix="/api/debug")
    
    if app.debug:
        app.include_router(debugRouter, prefix="/api/debug")

    app.include_router(pageRouter, prefix="")

    # include exception handlers
    @app.exception_handler(starletteHTTPException)
    async def page_NotFound(req: Request, exc: starletteHTTPException):
        if exc.status_code == 404:
            return FileResponse(
                config.locations.pages / "404.html",
                status_code=404,
            )

        else:
            return JSONResponse(
                content={"detail": exc.detail},
                status_code=exc.status_code,
            )

    # mount static paths
    log.debug(f"[MOUNT] mounting {config.locations.assets} at /assets")
    app.mount("/assets", StaticFiles(directory=config.locations.assets), name="assets")

    return app


"""
serve is the main entrypoint to the application which will handle overrides
from command lines arugments, on the configuration variables, and
performs the failsafe operations at that level.
"""


def serve(
    factory: Callable[[BaseSettings], FastAPI],
    config: BaseSettings,
    port: int = -1,
    host: str = "",
):
    """
    :port:
    defaults to -1, meaning, uses the port mentioned in configuration
    any other value > 0, overrides the port from configuration and uses
    the value instead

    Useful for deployment, when dynamic variables are involved

    :host:
    defaults to use value mentioned in configuration, any value other
    than empty string will be used on it and will raise error if the
    overriding value is not of apropriate type

    :factory:
    The app factory, which is a required parameter

    :config:
    BaseSettings instance to be used for the app
    """

    # create the app
    if not isinstance(config, BaseSettings):
        raise TypeError("Improper configuration")
        exit(1)

    try:
        if port >= 0:
            log.info(f"[CONFIG] port {port}")
            config.runtime.port = port

        if host:
            log.info(f"[CONFIG] host {host}")
            config.runtime.host = host

    except Exception as e:
        log.error(f"Error: {str(e)}")
        exit(1)

    app: FastAPI = factory(config)

    # set up logging

    # strip the url of its scheme
    try:
        config.runtime.host = parse_url(str(config.runtime.host)).host
    except Exception as e:
        log.error(f"Failed to parse host {config.runtime.host}")
        exit(1)

    # prepare the server configuration
    uvicorn.run(
        app=app,
        host=str(config.runtime.host).strip("/"),
        port=config.runtime.port,
        # reload=True if config.profile == "dev" else False,
        log_level="debug" if config.profile == "dev" else "warning",
    )


if __name__ == "__main__":
    serve(create_app, config)
