from fastapi import APIRouter

healthRouter = APIRouter(prefix="/health", tags=["debug"])

@healthRouter.get("/", response_model=dict[str, str])
async def health_check():
    return {"status": "ok"}