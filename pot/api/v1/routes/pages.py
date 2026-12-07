from fastapi import APIRouter
from fastapi.responses import FileResponse

from config import config

__all__ = ["pageRouter"]

pageRouter = APIRouter(
    tags=["page"],
    default_response_class=FileResponse,
)

pages = config.locations.pages
index = config.locations.home


@pageRouter.get("/editor", summary="Goto the studio")
async def goto_studio():
    return pages / "index.html"

@pageRouter.get("/", summary="Goto home")
async def goto_home():
    return pages / "home.html"
