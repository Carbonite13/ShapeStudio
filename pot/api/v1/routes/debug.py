"""
Rntime variable inpsection and verification endpoints
only active if the profile is in debug mode otherwise
the router is simply exluded from the app rather than
counter measured to prevent access

Won't be displayed in schema
"""

from fastapi import APIRouter

from config import config
from models.config import Locations, Metadata, Runtime

__all__ = ["debugRouter"]

debugRouter = APIRouter(
    tags=["debug"],
    include_in_schema=False,
)


@debugRouter.get(
    "/runtime",
    summary="Return runtime configuration variables such as host, port and cors configurations",
    response_model=Runtime,
)
async def rt_runtime():
    return config.runtime


@debugRouter.get(
    "/locations",
    summary="Return runtime directory resolutions and absolute paths",
)
async def rt_locations():
    return config.locations


@debugRouter.get("/meta", summary="Inspect metadata variables", response_model=Metadata)
async def rt_meta():
    return config.meta
