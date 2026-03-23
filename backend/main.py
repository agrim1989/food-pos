from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.db.database import init_db
from app.db.seeder import seed_if_empty
from app.services.event_bus import start_consumer, stop_consumer
from app.api.v1.endpoints import items, variants, audit, auth, stores, users, sales


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await seed_if_empty()
    await start_consumer()   # start async audit event bus
    yield
    await stop_consumer()    # flush + shutdown on app exit


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://frontend:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PREFIX = "/api/v1"
app.include_router(auth.router,    prefix=PREFIX)
app.include_router(users.router,   prefix=PREFIX)
app.include_router(stores.router,  prefix=PREFIX)
app.include_router(items.router,   prefix=PREFIX)
app.include_router(variants.router,prefix=PREFIX)
app.include_router(audit.router,   prefix=PREFIX)
app.include_router(sales.router,   prefix=PREFIX)


@app.get("/health")
async def health():
    return {"status": "ok", "version": settings.APP_VERSION}
